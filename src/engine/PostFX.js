import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const TacticalFilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.048 },
    uVignette: { value: 0.52 },
    uChromatic: { value: 0.0009 },
    uDamage: { value: 0.0 },
    uListen: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uChromatic;
    uniform float uDamage;
    uniform float uListen;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      // Radial Chromatic Aberration (spikes on shots, damage, explosions)
      vec2 dir = center * uChromatic * (1.0 + dist * 2.2);
      float r = texture2D(tDiffuse, vUv + dir).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir).b;
      vec3 color = vec3(r, g, b);

      // TLOU-style Listen Mode desaturation + acoustic sonar ring pulse
      if (uListen > 0.01) {
        float lum = dot(color, vec3(0.299, 0.587, 0.114));
        vec3 listenCol = vec3(lum * 0.72, lum * 0.82, lum * 0.92);
        float ring = smoothstep(0.03, 0.0, abs(fract(dist * 3.0 - uTime * 0.75) - 0.5));
        listenCol += vec3(0.18, 0.25, 0.30) * ring * uListen * 0.45;
        color = mix(color, listenCol, uListen * 0.88);
      }

      // Gritty cinema film grain
      float grain = (rand(vUv * 850.0 + fract(uTime * 13.7)) - 0.5) * uGrain;
      color += grain;

      // Subtle cool-tactical cinematic grade
      color = mix(color, color * vec3(0.97, 1.0, 1.03), 0.14);

      // Vignette (tightens during Listen Mode)
      float vigStrength = uVignette + uListen * 0.32;
      float vig = smoothstep(0.92, 0.22, dist * (1.0 + vigStrength * 0.42));
      color *= mix(1.0, vig, vigStrength);

      // Damage crimson pulse around screen edges
      float redEdge = smoothstep(0.2, 0.88, dist) * uDamage;
      color = mix(color, vec3(0.72, 0.03, 0.03), redEdge * 0.74);

      gl_FragColor = vec4(max(color, 0.0), 1.0);
    }
  `
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    const size = new THREE.Vector2();
    renderer.getSize(size);

    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.x, size.y),
      0.18, // subtle selective bloom without glare
      0.34,
      0.92
    );
    this.composer.addPass(this.bloomPass);

    this.filmPass = new ShaderPass(TacticalFilmShader);
    this.composer.addPass(this.filmPass);

    this.chromaticImpulse = 0;
    this.damageImpulse = 0;
    this.listenAmt = 0;
  }

  addChromaticKick(amount = 0.008) {
    this.chromaticImpulse = Math.min(0.024, this.chromaticImpulse + amount);
  }

  addDamagePulse(amount = 0.9) {
    this.damageImpulse = Math.min(1.0, this.damageImpulse + amount);
  }

  resize(width, height) {
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  render(elapsed, dt, hpRatio = 1, listenActive = false) {
    this.chromaticImpulse = Math.max(0, this.chromaticImpulse - dt * 0.034);
    this.damageImpulse = Math.max(0, this.damageImpulse - dt * 1.45);
    this.listenAmt = THREE.MathUtils.lerp(
      this.listenAmt,
      listenActive ? 1 : 0,
      Math.min(1, dt * 8)
    );

    const lowHpPulse =
      hpRatio < 0.42
        ? (0.28 + Math.sin(elapsed * 7.2) * 0.14) * (1 - hpRatio / 0.42)
        : 0;

    this.filmPass.uniforms.uTime.value = elapsed;
    this.filmPass.uniforms.uChromatic.value = 0.0008 + this.chromaticImpulse + lowHpPulse * 0.004;
    this.filmPass.uniforms.uDamage.value = Math.min(1, this.damageImpulse + lowHpPulse);
    this.filmPass.uniforms.uListen.value = this.listenAmt;

    this.composer.render();
  }
}
