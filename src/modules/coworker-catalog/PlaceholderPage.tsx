type Props = {
  title: string
}

export function PlaceholderPage({ title }: Props) {
  return (
    <section className="page">
      <header className="page-header">
        <p className="eyebrow">Калькулятор АГ</p>
        <h1>{title}</h1>
      </header>
      <div className="placeholder-card">
        <p>Раздел будет перенесён из админки ag_co_worker на следующем этапе.</p>
      </div>
    </section>
  )
}
