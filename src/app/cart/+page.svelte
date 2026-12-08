<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { DELIVERY_CHARGE_CENTS } from '../../domain/order';
  import { formatPrice } from '../../domain/product';
  import PriceTag from '../PriceTag.svelte';
  import { authHref } from '../auth-href';
  import { cart, removeFromCart, setCartQuantity } from '../cart';
  import type { LayoutData } from '../$types';

  let { data }: { data: LayoutData } = $props();

  let subtotalCents = $derived($cart.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0));
  let deliveryCents = $derived($cart.length > 0 ? DELIVERY_CHARGE_CENTS : 0);
  let totalCents = $derived(subtotalCents + deliveryCents);

  function proceed() {
    if (data.customer) {
      void goto('/checkout');
      return;
    }
    void goto(authHref(page.url, 'login', { redirectTo: '/checkout' }), { noScroll: true, keepFocus: true });
  }
</script>

<section class="container cart-page">
  <h1>Your cart</h1>

  {#if $cart.length === 0}
    <p class="empty">Your cart is empty.</p>
    <a class="btn btn-primary" href="/">Browse products</a>
  {:else}
    <ul class="lines">
      {#each $cart as line}
        <li>
          {#if line.imageUrl}
            <img class="thumb" src={line.imageUrl} alt="" />
          {:else}
            <div class="thumb placeholder"></div>
          {/if}
          <div class="meta">
            <a href="/product/{line.productId}">{line.name}</a>
            <p>
              <PriceTag cents={line.unitPriceCents} wasCents={line.wasCents} percent={line.discountPercent} />
              each{line.color ? ` · ${line.color}` : ''}{line.size ? ` · ${line.size}` : ''}
            </p>
          </div>
          <div class="stepper" role="group" aria-label="Quantity for {line.name}">
            <button type="button" class="step" disabled={line.quantity <= 1} onclick={() => setCartQuantity(line.productId, line.quantity - 1, line.color, line.size)} aria-label="Decrease">-</button>
            <span class="qty">{line.quantity}</span>
            <button type="button" class="step" onclick={() => setCartQuantity(line.productId, line.quantity + 1, line.color, line.size)} aria-label="Increase">+</button>
          </div>
          <span class="line-total">
            <PriceTag
              cents={line.unitPriceCents * line.quantity}
              wasCents={line.wasCents != null ? line.wasCents * line.quantity : null}
              percent={line.discountPercent}
            />
          </span>
          <button class="link-button" onclick={() => removeFromCart(line.productId, line.color, line.size)}>Remove</button>
        </li>
      {/each}
    </ul>

    <div class="summary ink-fade">
      <p class="ship">Subtotal {formatPrice(subtotalCents, 'GBP')}</p>
      <p class="ship">Delivery from <strong>{formatPrice(deliveryCents, 'GBP')}</strong></p>
      <p class="total">Total from {formatPrice(totalCents, 'GBP')}</p>
      <button class="btn btn-primary" type="button" onclick={proceed}>Proceed to checkout</button>
    </div>
  {/if}
</section>

<style>
  .cart-page {
    padding: clamp(24px, 5vw, 40px) 0 64px;
    max-width: 720px;
  }

  .empty {
    color: var(--text-secondary);
    margin: 12px 0 20px;
  }

  .lines {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin: 28px 0 8px;
  }

  .lines li {
    display: grid;
    grid-template-columns: 72px 1fr auto auto auto;
    align-items: center;
    gap: 16px;
    padding: 16px 0;
    border: none;
    border-bottom: 1px solid var(--border);
    background: none;
  }

  .thumb {
    width: 64px;
    height: 64px;
    object-fit: cover;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-subtle);
  }

  .meta a {
    font-weight: 600;
  }

  .meta p {
    color: var(--text-muted);
    font-size: 13px;
  }

  .stepper {
    display: inline-flex;
    align-items: center;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    overflow: hidden;
  }

  .step {
    width: 44px;
    height: 44px;
    border: none;
    background: var(--bg-subtle);
    color: var(--text-primary);
    font-size: 16px;
    cursor: pointer;
  }

  .step:hover:not(:disabled) {
    background: var(--border);
  }

  .step:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .qty {
    min-width: 28px;
    text-align: center;
    font-weight: 700;
  }

  .line-total {
    font-weight: 600;
    min-width: 4.5rem;
    text-align: right;
  }

  .link-button {
    min-height: 44px;
    padding: 0 4px;
    background: none;
    border: none;
    color: var(--text-muted);
    cursor: pointer;
  }

  .link-button:hover {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .summary {
    margin-top: 16px;
    padding: 36px 20px 20px;
    background: linear-gradient(180deg, transparent 0%, #111 24px);
  }

  .summary .ship {
    margin: 0 0 8px;
    color: #fff;
    font-size: 14px;
    font-weight: 500;
  }

  .summary .total {
    margin: 0 0 16px;
    color: #fff;
    font-size: 22px;
    font-weight: 700;
  }

  .summary .btn-primary {
    width: 100%;
    background: var(--pop);
    color: var(--ink);
    border-color: var(--ink);
    box-shadow: none;
  }

  .summary .btn-primary:hover {
    background: var(--pop);
    color: var(--ink);
    border-color: var(--ink);
  }

  @media (forced-colors: active) {
    .stepper {
      border: 2px solid CanvasText;
    }

    .link-button {
      color: LinkText;
      text-decoration: underline;
    }
  }

  @media (max-width: 640px) {
    .lines li {
      grid-template-columns: 56px 1fr auto;
      grid-template-areas:
        'thumb meta remove'
        'thumb stepper total';
      gap: 12px;
    }

    .thumb {
      grid-area: thumb;
      width: 56px;
      height: 56px;
    }

    .meta {
      grid-area: meta;
    }

    .link-button {
      grid-area: remove;
    }

    .stepper {
      grid-area: stepper;
    }

    .line-total {
      grid-area: total;
    }
  }
</style>
