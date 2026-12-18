import { Construction } from 'lucide-react'

export default function Placeholder({ item }) {
  return (
    <div className="card text-center">
      <Construction className="mx-auto mb-2 text-gold" size={32} />
      <h1 className="text-xl font-bold">{item.label}</h1>
      <p className="mt-2 text-sm text-mist">
        Page préparée, fonctionnalités à venir{item.step ? ` (étape ${item.step})` : ''}.
      </p>
    </div>
  )
}
