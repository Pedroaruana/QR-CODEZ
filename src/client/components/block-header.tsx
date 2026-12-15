import type { ReactNode } from 'react'

type BlockHeaderProps = {
  title: string
  children?: ReactNode
}

export const BlockHeader = ({ title, children }: BlockHeaderProps) => (
  <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-3 border-b border-line pb-4">
    <h2 className="text-[clamp(26px,2.6vw,42px)] leading-[1.05] font-medium tracking-tight text-balance">{title}</h2>
    {children}
  </div>
)
