import { HTMLAttributes } from 'react'

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return (
    <div
      className={`rounded-2xl border border-white/5 bg-[linear-gradient(180deg,rgba(17,24,39,0.66),rgba(10,12,18,0.78))] p-4 shadow-[0_10px_22px_rgba(0,0,0,0.12)] backdrop-blur-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-white/10 hover:shadow-[0_16px_28px_rgba(0,0,0,0.17)] active:translate-y-0 active:scale-[0.995] ${className}`}
      {...props}
    />
  )
}
