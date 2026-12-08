<script lang="ts">
  import { goto } from '$app/navigation';
  import { parseDeliveryOption, type DeliveryOptionId } from '../../domain/order';
  import { formatPrice } from '../../domain/product';
  import DeliveryFields from '../DeliveryFields.svelte';
  import PriceTag from '../PriceTag.svelte';
  import ShippingFields from '../ShippingFields.svelte';
  import { cart } from '../cart';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();

  let email = $state('');
  let fullName = $state('');
  let phone = $state('');
  let line1 = $state('');
  let city = $state('');
  let postcode = $state('');
  let country = $state('');
  let deliveryOption = $state<DeliveryOptionId>('standard');
  let primed = $state(false);
  let status = $state<'idle' | 'submitting' | 'error'>('idle');
  let errorMessage = $state('');

  $effect.pre(() => {
    if (primed) return;
    email = data.email;
    fullName = data.shipping?.fullName ?? '';
    phone = data.shipping?.phone ?? '';
    line1 = data.shipping?.line1 ?? '';
    city = data.shipping?.city ?? '';
    postcode = data.shipping?.postcode ?? '';
    country = data.shipping?.country ?? '';
    primed = true;
  });

  let subtotalCents = $derived($cart.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0));
  let delivery = $derived(parseDeliveryOption(deliveryOption));
  let deliveryCents = $derived($cart.length > 0 ? delivery.priceCents : 0);
  let totalCents = $derived(subtotalCents + deliveryCents);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    status = 'submitting';
    const response = await fetch('/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerEmail: email,
        shippingAddress: { fullName, phone, line1, line2: null, city, postcode, country },
        deliveryOption,
        items: $cart.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          color: line.color,
          size: line.size
        }))
      })
    });

    if (!response.ok) {
      status = 'error';
      errorMessage = (await response.json()).error ?? 'Could not start checkout';
      return;
    }

    const { orderId } = await response.json();
    await goto(`/checkout/pay/${orderId}`);
  }
</script>

<section class="container checkout">
  <h1>Checkout</h1>

  {#if $cart.length === 0}
    <p>Your cart is empty. <a href="/">Browse products</a></p>
  {:else}
    {#if data.signedIn}
      <p class="choice">Signed in as {data.email}.</p>
    {/if}

    <ul class="lines">
      {#each $cart as line}
        <li>
          <span
            >{line.name}{line.color ? ` · ${line.color}` : ''}{line.size ? ` · ${line.size}` : ''} &times; {line.quantity}</span
          >
          <span>
            <PriceTag
              cents={line.unitPriceCents * line.quantity}
              wasCents={line.wasCents != null ? line.wasCents * line.quantity : null}
              percent={line.discountPercent}
            />
          </span>
        </li>
      {/each}
    </ul>
    <p class="ship">{delivery.label} <strong>{formatPrice(deliveryCents, 'GBP')}</strong>.</p>
    <p class="total">Total: {formatPrice(totalCents, 'GBP')}</p>

    <form onsubmit={submit} class="card">
      <h2>Shipping</h2>
      {#if !data.signedIn}
        <div class="field">
          <label for="email">Email</label>
          <input id="email" type="email" autocomplete="email" bind:value={email} required />
        </div>
      {/if}
      <ShippingFields bind:fullName bind:phone bind:line1 bind:city bind:postcode bind:country />
      <DeliveryFields bind:selected={deliveryOption} />
      <button class="btn btn-primary" type="submit" disabled={status === 'submitting'}>
        {status === 'submitting' ? 'Continuing…' : 'Continue to payment'}
      </button>
      {#if errorMessage}
        <p class="error-text">{errorMessage}</p>
      {/if}
    </form>
  {/if}
</section>

<style>
  .checkout {
    max-width: 640px;
    padding: 40px 0 64px;
  }

  .choice {
    margin: 12px 0 20px;
    color: var(--text-secondary);
  }

  .lines {
    list-style: none;
    margin: 24px 0 8px;
  }

  .lines li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 16px;
    padding: 16px 2px;
    border-bottom: 1px solid var(--border);
  }

  .lines li span:first-child {
    min-width: 0;
  }

  .lines li span:last-child {
    flex: none;
  }

  .lines li:first-child {
    border-top: 1px solid var(--border);
  }

  .ship {
    margin: 18px 0 6px;
    color: var(--text-secondary);
  }

  .total {
    font-weight: 700;
    margin: 0 0 28px;
  }

  form {
    padding: clamp(18px, 4vw, 28px);
  }

  form h2 {
    margin-bottom: 18px;
  }
</style>
