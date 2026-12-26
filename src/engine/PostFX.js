import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const TacticalFilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.055 },
    uVignette: { value: 0.58 },
    uChromatic: { value: 0.0012 },
    uDamage: { value: 0.0 }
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
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      // Radial Chromatic Aberration (intensifies on gunshots & damage)
      vec2 dir = center * uChromatic * (1.0 + dist * 2.4);
      float r = texture2D(tDiffuse, vUv + dir).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir).b;
      vec3 color = vec3(r, g, b);

      // Subtle gritty cinema film grain
      float grain = (rand(vUv * 850.0 + fract(uTime * 13.7)) - 0.5) * uGrain;
      color += grain;

      // Cold-dark tactical color grade (subtle shadow lift + crisp contrast)
      color = mix(color, color * vec3(0.96, 1.0, 1.03), 0.18);

      // Vignette
      float vig = smoothstep(0.88, 0.24, dist * (1.0 + uVignette * 0.45));
      color *= mix(1.0, vig, uVignette);

      // Damage crimson pulse around edges
      float redEdge = smoothstep(0.18, 0.86, dist) * uDamage;
      color = mix(color, vec3(0.68, 0.03, 0.03), redEdge * 0.72);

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
      0.36, // strength: crisp glow on muzzle flash, sirens, flares, eyes
      0.42, // radius
      0.86  // threshold: only true emissive highlights bloom
    );
    this.composer.addPass(this.bloomPass);

    this.filmPass = new ShaderPass(TacticalFilmShader);
    this.composer.addPass(this.filmPass);

    this.chromaticImpulse = 0;
    this.damageImpulse = 0;
  }

  addChromaticKick(amount = 0.008) {
    this.chromaticImpulse = Math.min(0.022, this.chromaticImpulse + amount);
  }

  addDamagePulse(amount = 0.9) {
    this.damageImpulse = Math.min(1.0, this.damageImpulse + amount);
  }

  resize(width, height) {
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  render(elapsed, dt, hpRatio = 1) {
    this.chromaticImpulse = Math.max(0, this.chromaticImpulse - dt * 0.032);
    this.damageImpulse = Math.max(0, this.damageImpulse - dt * 1.45);

    const lowHpPulse =
      hpRatio < 0.42
        ? (0.28 + Math.sin(elapsed * 7.2) * 0.14) * (1 - hpRatio / 0.42)
        : 0;

    this.filmPass.uniforms.uTime.value = elapsed;
    this.filmPass.uniforms.uChromatic.value = 0.001 + this.chromaticImpulse + lowHpPulse * 0.004;
    this.filmPass.uniforms.uDamage.value = Math.min(1, this.damageImpulse + lowHpPulse);

    this.composer.render();
  }
}
