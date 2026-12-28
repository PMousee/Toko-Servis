// Kartu dasar: latar biru, border putih, sudut 16px
export default function Card({ className = "", children }) {
  return (
    <section className={`card ${className}`.trim()}>
      {children}
    </section>
  );
}
