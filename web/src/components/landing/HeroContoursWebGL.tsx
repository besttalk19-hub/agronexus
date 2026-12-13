"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { ArrowDown, ArrowRight } from "lucide-react";

interface HeroContoursWebGLProps {
  onOpenAuth: (mode: "login" | "register") => void;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Drifting agricultural highland topographic contour lines (terasering Nusantara)
const FRAGMENT_SHADER = `
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float val = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      val += amp * noise(p);
      p = rot * p * 1.98 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return val;
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 p = (vUv - 0.5) * aspect;

    // Slow organic drift across terraced highlands + gentle pointer offset
    vec2 drift = vec2(uTime * 0.028, -uTime * 0.016);
    vec2 mouseOffset = (uMouse - 0.5) * 0.22;

    // Domain warp to produce sweeping agricultural hillside terraces
    vec2 q = vec2(
      fbm(p * 1.35 + drift),
      fbm(p * 1.35 + vec2(4.2, 1.8) - drift * 0.65)
    );

    float elevation = fbm(p * 1.55 + q * 1.15 + mouseOffset);

    // Subtle ridge shaping so contours concentrate harmoniously on the right & lower terrain
    float ridgeBias = smoothstep(-0.7, 0.9, p.x * 0.55 - p.y * 0.35);
    float h = elevation * 1.15 + ridgeBias * 0.18;

    // Anti-aliased minor contour isolines (agricultural terrace steps)
    float minorFreq = 16.0;
    float minorVal = h * minorFreq;
    float minorDist = abs(fract(minorVal - 0.5) - 0.5) / max(fwidth(minorVal), 0.0005);
    float minorLine = 1.0 - smoothstep(0.65, 1.65, minorDist);

    // Anti-aliased major index contours every 4th elevation terrace
    float majorFreq = 4.0;
    float majorVal = h * majorFreq;
    float majorDist = abs(fract(majorVal - 0.5) - 0.5) / max(fwidth(majorVal), 0.0005);
    float majorLine = 1.0 - smoothstep(0.8, 1.95, majorDist);

    // Deep volcanic soil & shaded forest canopy base palette
    vec3 valleyColor = vec3(0.043, 0.063, 0.051);   // #0B100D
    vec3 slopeColor  = vec3(0.075, 0.118, 0.090);   // #131E17
    vec3 ridgeColor  = vec3(0.118, 0.184, 0.137);   // #1E2F23

    vec3 baseBg = mix(valleyColor, slopeColor, smoothstep(0.28, 0.68, h));
    baseBg = mix(baseBg, ridgeColor, smoothstep(0.66, 0.98, h) * 0.65);

    // Line colors: botanical sage for minor contours, luminous harvest ochre on high peaks
    vec3 sageContour = vec3(0.32, 0.58, 0.42);
    vec3 goldContour = vec3(0.79, 0.61, 0.30);
    vec3 majorTone = mix(vec3(0.46, 0.78, 0.56), goldContour, smoothstep(0.64, 0.96, h));

    // Gentle readability fade on the left text zone while keeping contours visible across full viewport
    float textMask = smoothstep(-0.62, 0.45, p.x);
    float contourIntensity = mix(0.42, 0.95, textMask);

    vec3 color = baseBg;
    color = mix(color, sageContour, minorLine * 0.24 * contourIntensity);
    color = mix(color, majorTone, majorLine * 0.52 * contourIntensity);

    // Subtle elevation glow near mouse cursor
    float pointerProx = exp(-length((vUv - uMouse) * aspect) * 3.8);
    color += majorTone * majorLine * pointerProx * 0.22;

    // Soft bottom vignette for seamless transition into pinned showcase
    float bottomFade = smoothstep(0.0, 0.24, vUv.y);
    color = mix(vec3(0.047, 0.067, 0.055), color, bottomFade);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function HeroContoursWebGL({ onOpenAuth }: HeroContoursWebGLProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const sectionEl = sectionRef.current;
    if (!mountEl || !sectionEl) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement("canvas");
        const gl =
          probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
        if (!gl) return true;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uResolution: {
          value: new THREE.Vector2(
            mountEl.clientWidth || window.innerWidth,
            mountEl.clientHeight || window.innerHeight
          ),
        },
        uMouse: { value: new THREE.Vector2(0.68, 0.45) },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });

    const updateSize = () => {
      const width = mountEl.clientWidth || window.innerWidth;
      const height = mountEl.clientHeight || window.innerHeight;
      renderer.setSize(width, height, false);
      material.uniforms.uResolution.value.set(width, height);
    };

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    mountEl.appendChild(renderer.domElement);

    updateSize();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const targetMouse = new THREE.Vector2(0.68, 0.45);
    const currentMouse = new THREE.Vector2(0.68, 0.45);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = sectionEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = THREE.MathUtils.clamp(
        (e.clientX - rect.left) / rect.width,
        0,
        1
      );
      const ny = THREE.MathUtils.clamp(
        1 - (e.clientY - rect.top) / rect.height,
        0,
        1
      );
      targetMouse.set(nx, ny);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("resize", updateSize, { passive: true });

    let isVisible = true;
    let disposed = false;
    let frameId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const renderFrame = () => {
      if (disposed || !isVisible) return;

      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.1);
      lastNow = now;

      elapsed += dt;
      material.uniforms.uTime.value = elapsed;

      const damping = 1 - Math.exp(-3.2 * dt);
      currentMouse.lerp(targetMouse, damping);
      material.uniforms.uMouse.value.copy(currentMouse);

      renderer.render(scene, camera);

      if (prefersReducedMotion) return;

      if (isSoftwareGl) {
        afterDraw(renderFrame);
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries[0]?.isIntersecting ?? true;
        if (visible && !isVisible) {
          isVisible = true;
          lastNow = performance.now();
          renderFrame();
        } else if (!visible && isVisible) {
          isVisible = false;
          cancelAnimationFrame(frameId);
          clearTimeout(frameId);
        }
      },
      { threshold: 0.02 }
    );
    observer.observe(sectionEl);

    renderFrame();

    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", updateSize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-[#0C110E] text-[#F4F5F2]"
    >
      {/* Isolated WebGL Canvas Layer */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      />

      {/* Foreground Editorial Content */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 lg:px-10 pt-28 pb-10 lg:pt-36 lg:pb-14 flex-1 flex flex-col justify-center">
        <div className="max-w-3xl">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#9AC5A8] mb-5">
            Ekosistem B2B{" "}
            <span className="mx-2 text-white/30" aria-hidden="true">
              ·
            </span>{" "}
            Sistem Pendukung Keputusan Agribisnis
          </p>

          <h1
            className="font-display font-bold tracking-tight text-white text-balance"
            style={{
              fontSize: "clamp(2.15rem, 4.4vw, 4rem)",
              lineHeight: 1.08,
            }}
          >
            Integrasikan Pengadaan Bahan Baku Pertanian dengan Analitik
            Prediktif &amp; Digital Twin
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[#C7D1C9] leading-relaxed max-w-2xl text-pretty">
            AgroNexus menghubungkan pemasok, koperasi, distributor, dan
            perusahaan agroindustri dalam satu platform—mengurangi risiko
            fluktuasi harga, ketidakpastian pasokan, dan kerugian persediaan.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Masuk ke Platform</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-medium text-[#E6ECE7] hover:text-white border border-white/25 hover:border-white/45 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Daftar Mitra
            </button>

            <a
              href="#8-fitur-utama"
              className="inline-flex items-center justify-center px-4 py-3.5 text-sm font-medium text-[#9AC5A8] hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Pelajari 8 Fitur
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Architectural Pillar Strip */}
      <div className="relative z-10 border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-6 lg:px-10 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#B7C4BA]">
            <span className="font-medium text-[#EFF3F0]">
              8 Modul Analitik Terpadu
            </span>
            <span className="text-white/25" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-[#EFF3F0]">
              9 Komoditas &amp; Hortikultura
            </span>
            <span className="text-white/25" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-[#EFF3F0]">
              Cold Start &amp; Upload CSV
            </span>
            <span className="text-white/25" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-[#EFF3F0]">
              End-to-End B2B PO
            </span>
          </div>

          <a
            href="#ekosistem"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#9AC5A8] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>Telusuri Rantai Nilai</span>
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
