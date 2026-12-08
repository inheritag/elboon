<script lang="ts">
  import { enhance } from '$app/forms';
  import { deliveryLabelForCents, orderDeliveryCents } from '../../../../domain/order';
  import { formatPrice } from '../../../../domain/product';
  import PriceTag from '../../../PriceTag.svelte';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();
  let deliveryCents = $derived(orderDeliveryCents(data.order));
</script>

<section class="container pay">
  <h1>Payment</h1>
  <p>
    Amount due:
    <strong>{formatPrice(data.order.total_cents, 'GBP')}</strong>
  </p>

  <ul class="card lines">
    {#each data.order.items as item}
      <li>
        <span>{item.productName} &times; {item.quantity}</span>
        <span>
          <PriceTag
            cents={item.unitPriceCents * item.quantity}
            wasCents={item.wasCents != null ? item.wasCents * item.quantity : null}
            percent={item.discountPercent}
          />
        </span>
      </li>
    {/each}
    {#if deliveryCents > 0}
      <li>
        <span>{deliveryLabelForCents(deliveryCents)}</span>
        <span>{formatPrice(deliveryCents, 'GBP')}</span>
      </li>
    {/if}
  </ul>

  {#if data.expired}
    <p class="error">This checkout has expired.</p>
    <a class="btn btn-secondary" href="/cart">Back to cart</a>
  {:else if !data.stripe && !data.devMode}
    <p class="error">Payment is not set up.</p>
  {:else}
    <div class="actions">
      <form method="POST" action="?/pay" use:enhance>
        <button class="btn btn-primary" type="submit">{data.stripe ? 'Pay' : 'Place order'}</button>
      </form>
      <form method="POST" action="?/cancel" use:enhance>
        <button class="btn btn-secondary" type="submit">Cancel</button>
      </form>
    </div>
    {#if data.devMode && !data.stripe}
      <p class="fine">Dev: no real charge.</p>
    {/if}
  {/if}
  {#if form?.error}
    <p class="error">{form.error}</p>
  {/if}
</section>

<style>
  .pay {
    max-width: 520px;
    padding: 48px 0 64px;
  }

  .lines {
    list-style: none;
    padding: 16px 20px;
    margin: 24px 0;
  }

  .lines li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 16px;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }

  .lines li:last-child {
    border-bottom: none;
  }

  .lines li span:first-child {
    min-width: 0;
  }

  .lines li span:last-child {
    flex: none;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  @media (max-width: 520px) {
    .actions {
      flex-direction: column;
    }
  }

  .fine {
    margin-top: 16px;
    font-size: 13px;
    color: var(--text-muted);
  }

  .error {
    margin-top: 16px;
    color: var(--ink);
    font-weight: 600;
  }
</style>
