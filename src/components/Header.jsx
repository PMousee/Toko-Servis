import { CirclePlus, Menu, Wrench } from "lucide-react";

const today = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
}).format(new Date());

export default function Header({ onMenuClick, onNewSale, onNewService }) {
  return (
    <header className="dash-header">
      <div className="dash-header__left">
        <button
          type="button"
          onClick={onMenuClick}
          className="menu-btn"
          aria-label="Buka menu"
        >
          <Menu />
        </button>

        <div className="dash-header__titles">
          <h1 className="dash-header__title">DASHBOARD</h1>
          <p className="dash-header__date">{today}</p>
        </div>
      </div>

      <div className="dash-header__actions">
        {onNewService && (
          <button
            type="button"
            onClick={onNewService}
            className="dash-header__btn dash-header__btn--service"
          >
            <Wrench className="dash-header__btn-icon" strokeWidth={1.6} />
            Terima Service
          </button>
        )}
        {onNewSale && (
          <button
            type="button"
            onClick={onNewSale}
            className="dash-header__btn dash-header__btn--sale"
          >
            <CirclePlus className="dash-header__btn-icon" strokeWidth={1.6} />
            Transaksi Baru
          </button>
        )}
      </div>
    </header>
  );
}
