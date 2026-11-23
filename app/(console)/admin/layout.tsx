import './console.css'
import Shell from './ui/Shell'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="console">
      <Shell>{children}</Shell>
    </div>
  )
}
