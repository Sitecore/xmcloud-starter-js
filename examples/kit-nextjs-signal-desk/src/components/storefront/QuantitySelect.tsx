export function QuantitySelect({ label, value = 1, max }: { label: string; value?: number; max: number }) {
  return (
    <label className="quantity-field">
      <span>{label}</span>
      <select name="quantity" key={value} defaultValue={value}>
        {Array.from({ length: max }, (_, index) => index + 1).map(count =>
          <option key={count} value={count}>{count}</option>)}
        {value > max && <option value={value} disabled>{value}</option>}
      </select>
    </label>
  );
}
