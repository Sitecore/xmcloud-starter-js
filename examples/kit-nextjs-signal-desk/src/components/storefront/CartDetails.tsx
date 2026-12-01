import { editCart } from '../../app/[locale]/actions';
import { copy, formatPrice, type Locale } from '../../lib/content';
import type { resolveProduct } from '../../lib/products';
import { NavigationLink } from './NavigationLink';
import { PendingButton } from './PendingButton';
import { QuantitySelect } from './QuantitySelect';
import { Asset, CartIcon } from './Storefront';

type CartLine = {
  sku: string;
  count: number;
  maxQuantity: number;
  product: Awaited<ReturnType<typeof resolveProduct>>;
};

export function CartDetails({ locale, lines, total, stockShortage, showStockMessage }: {
  locale: Locale; lines: CartLine[]; total: number; stockShortage: boolean; showStockMessage: boolean;
}) {
  const t = copy[locale];
  const shop = `/${locale}/shop`;

  return (
    <section className="cart-details">
      <div className="cart-heading">
        <h1>{t.cart}</h1>
        {lines.length > 0 && <NavigationLink className="cart-shop-link" href={shop}>{t.continueShopping}</NavigationLink>}
      </div>
      {showStockMessage && <p className="cart-notice" role="status">{t.stockChanged}</p>}
      {lines.length ? <div className="cart-layout">
        <ul className="cart-lines">
          {lines.map(({ sku, count, maxQuantity, product }) => {
            const title = product?.title ?? sku;
            const price = product?.price;
            return (
              <li className="cart-line" key={sku}>
                <div className="cart-thumbnail">
                  {product?.asset || product?.image
                    ? <Asset fields={undefined} kind={product.asset} image={product.image} />
                    : <CartIcon />}
                </div>
                <div className="cart-item">
                  <h2>{product ? <NavigationLink href={`/${locale}/${product.path}`}>{title}</NavigationLink> : title}</h2>
                  <p>{price === undefined ? t.itemUnavailable : `${formatPrice(locale, price)} ${t.unitPrice}`}</p>
                  <div className="cart-item-actions">
                    {price !== undefined && maxQuantity > 0 ? (
                      <form className="cart-quantity" action={editCart.bind(null, locale, 'update', sku, undefined)}>
                        <QuantitySelect label={t.quantity} value={count} max={maxQuantity} />
                        <PendingButton className="cart-update" aria-label={`${t.updateQuantity} ${title}`}>{t.updateQuantity}</PendingButton>
                      </form>
                    ) : <span>{t.quantity} {count}</span>}
                    <form action={editCart.bind(null, locale, 'remove', sku, undefined)}>
                      <PendingButton className="cart-remove" aria-label={`${t.remove} ${title}`}>{t.remove}</PendingButton>
                    </form>
                  </div>
                </div>
                {price !== undefined && <strong className="cart-line-total">{formatPrice(locale, price * count)}</strong>}
              </li>
            );
          })}
        </ul>
        <aside className="cart-summary">
          <h2>{t.orderSummary}</h2>
          <dl><dt>{t.total}</dt><dd>{formatPrice(locale, total)}</dd></dl>
          {!stockShortage && <NavigationLink className="button cart-checkout" href={`/${locale}/checkout`}>{t.checkout}</NavigationLink>}
        </aside>
      </div> : (
        <div className="cart-empty">
          <CartIcon />
          <p>{t.empty}</p>
          <NavigationLink className="button cart-checkout" href={shop}>{t.continueShopping}</NavigationLink>
        </div>
      )}
    </section>
  );
}
