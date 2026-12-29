import Card from "./Card.jsx";

const rupiah = (n) => `Rp ${n.toLocaleString("id-ID")}`;

// Barang yang sama dijumlahkan jadi satu baris
function summarize(sales) {
  const byId = {};
  for (const s of sales) {
    byId[s.id] = { ...s, qty: (byId[s.id]?.qty ?? 0) + s.qty, total: (byId[s.id]?.total ?? 0) + s.price * s.qty };
  }
  const list = Object.values(byId);
  const perCategory = {};
  for (const i of list) perCategory[i.category] = (perCategory[i.category] ?? 0) + i.total;
  const units = list.reduce((n, i) => n + i.qty, 0);
  const total = list.reduce((n, i) => n + i.total, 0);
  return {
    summary: `${units} Unit Dari ${list.length} Jenis Barang, Total ${rupiah(total)}`,
    categories: Object.entries(perCategory).map(([c, v]) => `${c} ${rupiah(v)}`),
    items: list.map((i) => ({ id: i.id, name: i.name, spec: `${i.category}, ${i.spec}`, qty: `${i.qty} Unit`, price: rupiah(i.total) })),
  };
}

export default function SoldItems({ dayLabel, sales }) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 6);
  const daySales = sales.filter((s) => new Date(s.date) >= since && s.day === dayLabel);
  const { summary, categories, items } = summarize(daySales);

  return (
    <Card className="sold-items">
      <div className="sold-items__header">
        <h2 className="sold-items__title">Barang Terjual ({dayLabel})</h2>
        <p className="sold-items__summary">{summary}</p>
      </div>

      <div className="sold-items__categories">
        {categories.map((category) => (
          <span key={category} className="sold-items__pill">
            {category}
          </span>
        ))}
      </div>

      <ul className="sold-items__list">
        {items.map((item) => (
          <li key={item.id} className="sold-items__row">
            <div className="sold-items__info">
              <p className="sold-items__name">{item.name}</p>
              <p className="sold-items__spec">{item.spec}</p>
            </div>
            <div className="sold-items__right">
              <p className="sold-items__qty">{item.qty}</p>
              <p className="sold-items__price">{item.price}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
