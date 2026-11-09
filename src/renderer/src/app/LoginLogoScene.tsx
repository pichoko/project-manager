import appLogo from '../../../../build/icon.png'

export function LoginLogoScene(): JSX.Element {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#08090b]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(190,18,32,0.2),transparent_48%)]" />
      <img
        src={appLogo}
        alt=""
        className="absolute left-1/2 top-[44%] h-[min(112vh,1200px)] w-[min(100vw,1000px)] -translate-x-1/2 -translate-y-1/2 object-contain opacity-100 mix-blend-screen drop-shadow-[0_0_64px_rgba(230,25,42,0.3)]"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,6,8,0.08)_28%,rgba(5,6,8,0.18)_62%,#07080a_88%)]" />
    </div>
  )
}
