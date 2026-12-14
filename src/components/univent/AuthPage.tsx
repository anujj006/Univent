import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../../lib/api";

export type AuthPayload = {
  mode: "login" | "register";
  role: "student" | "organizer";
  fullName?: string;
  email: string;
  password: string;
  demo?: "student" | "organizer";
};

type Props = {
  onClose: () => void;
  onSignIn?: (payload: AuthPayload) => Promise<void>;
};

const LINE = "#e4d9c8";

export default function AuthPage({ onClose, onSignIn }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState<"student" | "organizer">("student");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (payload: AuthPayload) => {
    if (!onSignIn || pending) return;
    setError(null);
    setPending(true);
    try {
      await onSignIn(payload);
    } catch (cause) {
      setError(errorMessage(cause));
      setPending(false);
    }
  };

  useEffect(() => {
    let active = true;
    let renderer: any;
    let geometry: any;
    let material: any;
    let animationId = 0;

    const initThree = (THREE: any) => {
      if (!canvasRef.current || !active) return;
      const canvas = canvasRef.current;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      const uniforms = {
        u_time: { value: 0 },
        u_resolution: {
          value: new THREE.Vector2(window.innerWidth * 2, window.innerHeight * 2),
        },
        u_opacities: { value: [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.55, 0.7, 0.85, 1.0] },
        u_colors: {
          value: [
            new THREE.Vector3(0.95, 0.88, 0.68),
            new THREE.Vector3(0.83, 0.66, 0.38),
            new THREE.Vector3(0.97, 0.94, 0.88),
            new THREE.Vector3(0.95, 0.88, 0.68),
            new THREE.Vector3(0.83, 0.66, 0.38),
            new THREE.Vector3(0.97, 0.94, 0.88),
          ],
        },
        u_total_size: { value: 20.0 },
        u_dot_size: { value: 5.0 },
        u_reverse: { value: 0 },
      };

      material = new THREE.ShaderMaterial({
        vertexShader: `
          precision mediump float;
          uniform vec2 u_resolution;
          out vec2 fragCoord;
          void main() {
            gl_Position = vec4(position, 1.0);
            fragCoord = (position.xy + 1.0) * 0.5 * u_resolution;
            fragCoord.y = u_resolution.y - fragCoord.y;
          }
        `,
        fragmentShader: `
          precision mediump float;
          in vec2 fragCoord;

          uniform float u_time;
          uniform float u_opacities[10];
          uniform vec3 u_colors[6];
          uniform float u_total_size;
          uniform float u_dot_size;
          uniform vec2 u_resolution;
          uniform int u_reverse;

          out vec4 fragColor;

          float PHI = 1.61803398874989484820459;
          float random(vec2 xy) {
              return fract(tan(distance(xy * PHI, xy) * 0.5) * xy.x);
          }

          void main() {
              vec2 st = fragCoord.xy;
              st.x -= abs(floor((mod(u_resolution.x, u_total_size) - u_dot_size) * 0.5));
              st.y -= abs(floor((mod(u_resolution.y, u_total_size) - u_dot_size) * 0.5));

              float opacity = step(0.0, st.x) * step(0.0, st.y);

              vec2 st2 = vec2(int(st.x / u_total_size), int(st.y / u_total_size));

              float frequency = 5.0;
              float show_offset = random(st2);
              float rand = random(st2 * floor((u_time / frequency) + show_offset + frequency));
              opacity *= u_opacities[int(rand * 10.0)];
              opacity *= 1.0 - step(u_dot_size / u_total_size, fract(st.x / u_total_size));
              opacity *= 1.0 - step(u_dot_size / u_total_size, fract(st.y / u_total_size));

              vec3 color = u_colors[int(show_offset * 6.0)];

              float animation_speed_factor = 3.0;
              vec2 center_grid = u_resolution / 2.0 / u_total_size;
              float dist_from_center = distance(center_grid, st2);

              float timing_offset_intro = dist_from_center * 0.01 + (random(st2) * 0.15);

              float current_timing_offset = timing_offset_intro;
              opacity *= step(current_timing_offset, u_time * animation_speed_factor);
              opacity *= clamp((1.0 - step(current_timing_offset + 0.1, u_time * animation_speed_factor)) * 1.25, 1.0, 1.25);

              fragColor = vec4(color, opacity);
              fragColor.rgb *= fragColor.a;
          }
        `,
        uniforms: uniforms,
        glslVersion: THREE.GLSL3,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneFactor,
        transparent: true,
      });

      geometry = new THREE.PlaneGeometry(2, 2);
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      const startTime = performance.now();
      const animate = () => {
        if (!active) return;
        animationId = requestAnimationFrame(animate);
        uniforms.u_time.value = (performance.now() - startTime) / 1000.0;
        renderer.render(scene, camera);
      };
      animate();

      const handleResize = () => {
        renderer.setSize(window.innerWidth, window.innerHeight);
        uniforms.u_resolution.value.set(window.innerWidth * 2, window.innerHeight * 2);
      };
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    };

    // Load Three.js from a CDN to keep the bundle small.
    const win = window as any;
    let removeResize: (() => void) | undefined;
    if (win.THREE) {
      removeResize = initThree(win.THREE);
    } else {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
      script.async = true;
      script.onload = () => {
        if (win.THREE) initThree(win.THREE);
      };
      document.head.appendChild(script);
    }

    return () => {
      active = false;
      if (removeResize) removeResize();
      if (animationId) cancelAnimationFrame(animationId);
      if (renderer) renderer.dispose();
      if (geometry) geometry.dispose();
      if (material) material.dispose();
    };
  }, []);

  const roleLabel = role === "student" ? "student" : "organizer";
  const modeLabel = isLogin ? "Sign in" : "Sign up";

  return (
    <div
      style={{ background: "#2b0a0d" }}
      className="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden overflow-y-auto font-sans text-cream"
    >
      {/* Animated dot canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      {/* Vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            "radial-gradient(circle at center, rgba(43,10,13,0.85) 0%, rgba(43,10,13,0.35) 55%, rgba(43,10,13,0.75) 100%)",
        }}
      />

      {/* Back to site */}
      <button
        type="button"
        onClick={onClose}
        style={{ color: "#f7f0e1" }}
        className="absolute left-6 top-6 z-[3] inline-flex cursor-pointer items-center gap-2 border-none bg-transparent text-sm font-medium opacity-70 transition-opacity hover:opacity-100"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M10 3L5 8l5 5" />
        </svg>
        univent
      </button>

      {/* Card */}
      <div className="relative z-[2] m-6 w-full max-w-[480px] rounded-[22px] border border-[#e6dccb] bg-[#f8f2e7] px-8 pb-6 pt-6 text-plum shadow-[0_30px_90px_rgba(0,0,0,0.6)]">
        {/* Brand + close */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-10 items-center justify-center rounded-lg border border-plum/15 text-plum">
              <svg viewBox="0 0 28 22" fill="none" aria-hidden="true" className="h-[18px] w-[23px]">
                <rect x="1" y="1.3" width="26" height="19.4" rx="4" stroke="currentColor" strokeWidth="1.6" />
                <path d="M1.5 7h25" stroke="currentColor" strokeWidth="1.6" />
                <path d="M9 7v13.3" stroke="currentColor" strokeWidth="1.6" />
                <path d="M14.2 12.3h7.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
              </svg>
            </span>
            <span className="text-[22px] font-semibold tracking-[-0.03em]">univent</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e0d5c3] bg-transparent text-plum/70 transition-colors hover:bg-plum/5 hover:text-plum"
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        {/* Role switch */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#e6dccb] bg-[#efe6d6] p-1.5">
          {(["student", "organizer"] as const).map((item) => {
            const active = role === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setRole(item)}
                className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-3 py-2 transition-colors ${
                  active
                    ? "bg-[#2b0a0d] text-cream shadow-[0_4px_14px_rgba(43,10,13,0.35)]"
                    : "bg-transparent text-plum/55 hover:text-plum"
                }`}
              >
                <span className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                  {item === "student" ? (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 9l10-5 10 5-10 5-10-5z" />
                      <path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="16" rx="3" />
                      <path d="M8 3v4M16 3v4M3 10h18" />
                    </svg>
                  )}
                  {item === "student" ? "Student" : "Organizer"}
                </span>
                <span className={`text-[10.5px] ${active ? "text-cream/65" : "text-plum/45"}`}>
                  {item === "student" ? "Find and join events" : "Run your events"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Copy */}
        <p className="mt-6 text-[10.5px] font-medium uppercase tracking-[0.16em] text-[#a67c4b]">
          {role} access
        </p>
        <h1 className="mt-2 text-[34px] font-medium leading-[1.02] tracking-[-0.045em]">
          {isLogin ? "Welcome back to campus." : "Welcome to campus."}
        </h1>
        <p className="mt-3 max-w-[330px] text-[13.5px] leading-[1.6] text-plum/60">
          {isLogin
            ? "Your events, clubs and tickets are right where you left them."
            : "Create your account to save seats and carry your tickets."}
        </p>

        {/* Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit({
              mode: isLogin ? "login" : "register",
              role,
              fullName,
              email,
              password,
            });
          }}
          className="mt-6 flex flex-col gap-4"
        >
          {!isLogin && (
            <div>
              <label htmlFor="auth-name" className="mb-2 block text-[12.5px] font-medium text-plum/80">
                Full name
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum/35">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
                  </svg>
                </span>
                <input
                  id="auth-name"
                  type="text"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Ada Lovelace"
                  required
                  className="w-full rounded-xl border bg-[#f3ecdd] py-3 pl-10 pr-3.5 text-[13.5px] text-plum placeholder:text-plum/30 focus:border-plum/40 focus:outline-none"
                  style={{ borderColor: LINE }}
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-2 block text-[12.5px] font-medium text-plum/80">
              Campus email
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum/35">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <path d="M3.5 7l8.5 6 8.5-6" />
                </svg>
              </span>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@campus.edu"
                autoComplete="email"
                required
                className="w-full rounded-xl border bg-[#f3ecdd] py-3 pl-10 pr-3.5 text-[13.5px] text-plum placeholder:text-plum/30 focus:border-plum/40 focus:outline-none"
                style={{ borderColor: LINE }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-2 block text-[12.5px] font-medium text-plum/80">
              Password
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-plum/35">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4.5" y="10" width="15" height="10" rx="2.5" />
                  <path d="M8 10V7.5a4 4 0 018 0V10" />
                </svg>
              </span>
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your secret handshake"
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
                className="w-full rounded-xl border bg-[#f3ecdd] py-3 pl-10 pr-11 text-[13.5px] text-plum placeholder:text-plum/30 focus:border-plum/40 focus:outline-none"
                style={{ borderColor: LINE }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 flex -translate-y-1/2 cursor-pointer items-center justify-center border-none bg-transparent p-1 text-plum/40 hover:text-plum/70"
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 3l18 18" />
                    <path d="M10.6 6.2A9.9 9.9 0 0112 6c5 0 9 6 9 6a17 17 0 01-3.3 3.9" />
                    <path d="M6.3 7.7A17 17 0 003 12s4 6 9 6a9.7 9.7 0 004.3-1" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z" />
                    <circle cx="12" cy="12" r="2.6" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#c98a7a]/50 bg-[#f6e4dd] px-3.5 py-2.5 text-[11.5px] leading-[1.5] text-[#7c2d20]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending || !onSignIn}
            className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2b0a0d] px-4 py-3.5 text-[14px] font-medium text-cream transition-colors hover:bg-[#3c1014] disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? (isLogin ? "Signing in…" : "Creating account…") : `${modeLabel} as ${roleLabel}`}
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold text-[#2b0a0d]">
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
              </svg>
            </span>
          </button>
        </form>

        {/* Divider */}
        <div className="my-4 flex items-center gap-3">
          <span className="h-px flex-1" style={{ background: LINE }} />
          <span className="text-[10.5px] uppercase tracking-[0.12em] text-plum/35">or</span>
          <span className="h-px flex-1" style={{ background: LINE }} />
        </div>

        {/* SSO */}
        <button
          type="button"
          disabled={pending || !onSignIn}
          onClick={() => void submit({ mode: "login", role, email: "", password: "", demo: role })}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border bg-transparent px-4 py-3.5 text-[13.5px] font-medium text-plum/85 transition-colors hover:bg-plum/[0.04] disabled:cursor-wait disabled:opacity-60"
          style={{ borderColor: LINE }}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 9l10-5 10 5-10 5-10-5z" />
            <path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />
          </svg>
          Continue with your campus SSO as {roleLabel}
        </button>

        {/* Note */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#f0e7d7] px-3.5 py-3">
          <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#d2a960]" />
          <p className="text-[11px] leading-[1.55] text-plum/55">
            {isLogin
              ? "Demo accounts: student@univent.local or organizer@univent.local, password Passw0rd123. SSO signs in as the demo account for the role you pick."
              : "New accounts start as students. Use a password of 8+ characters with a letter and a digit."}
          </p>
        </div>

        <p className="mt-4 text-center text-[12.5px] text-plum/50">
          {isLogin ? "New here?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => setIsLogin((v) => !v)}
            className="cursor-pointer border-none bg-transparent p-0 text-[12.5px] font-semibold text-plum underline decoration-plum/25 underline-offset-[3px] hover:decoration-plum/60"
          >
            {isLogin ? "Create an account" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}
