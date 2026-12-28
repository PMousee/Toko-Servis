import Card from "./Card.jsx";
import { sum } from "../store.js";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export default function WeeklyChart({ sales, selectedDay, onSelect }) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 6);
  const week = sales.filter((s) => s.date >= since);
  const data = DAYS.map((day) => ({
    day,
    value: Math.round(sum(week.filter((s) => s.day === day), (s) => s.price * s.qty) / 100000) / 10,
  }));
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card className="weekly-chart">
      <h2 className="weekly-chart__title">Penjualan 7 Hari Terakhir</h2>
      <p className="weekly-chart__subtitle">
        Dalam Jutaan, Pilih Satu Hari Untuk Melihat Barang Yang Terjual
      </p>

      <div className="weekly-chart__bars">
        {data.map(({ day, value }) => {
          const selected = selectedDay === day;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelect(day)}
              aria-pressed={selected}
              className="weekly-chart__col"
            >
              <span>{String(value).replace(".", ",")}</span>
              <span
                style={{ height: `${(value / max) * 130}px` }}
                className={`weekly-chart__bar ${selected ? "weekly-chart__bar--selected" : ""}`}
              />
              <span>{day}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
