import appLogo from '../../../../build/icon.png'

export function LoginLogoScene(): JSX.Element {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 hidden overflow-hidden lg:block">
      <div className="login-logo-orbit absolute left-[30%] top-1/2 aspect-square w-[min(56vw,68vh)] -translate-x-1/2 -translate-y-1/2">
        <span className="login-logo-ring login-logo-ring-one" />
        <span className="login-logo-ring login-logo-ring-two" />
        <span className="login-logo-ring login-logo-ring-three" />
        <img src={appLogo} alt="" className="absolute inset-[18%] h-[64%] w-[64%] object-contain opacity-25 mix-blend-screen" />
      </div>
    </div>
  )
}
