import { brand } from '../config/brand'

export function Brand() {
  return (
    <div>
      {/* El logo tiene texto gris y guinda: necesita fondo claro sobre la barra guinda. */}
      <div className="rounded-lg bg-white px-3 py-2.5 shadow-sm">
        <img src={brand.logo} alt={brand.university} width={577} height={194} className="h-auto w-full object-contain" />
      </div>
      <div className="mt-5 border-t border-white/15 pt-4 text-sm font-medium">Grados y Títulos</div>
    </div>
  )
}
