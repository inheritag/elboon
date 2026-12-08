<script lang="ts">
  import { DELIVERY_OPTIONS, type DeliveryOptionId } from '../domain/order';
  import { formatPrice } from '../domain/product';

  let {
    selected = $bindable<DeliveryOptionId>('standard'),
    currency = 'GBP'
  }: {
    selected?: DeliveryOptionId;
    currency?: string;
  } = $props();
</script>

<fieldset class="delivery">
  <legend>Delivery</legend>
  <div class="options">
    {#each DELIVERY_OPTIONS as option}
      <label class="option" class:active={selected === option.id}>
        <input type="radio" name="deliveryOption" value={option.id} bind:group={selected} />
        <span class="copy">
          <strong>{option.label}</strong>
          <span class="eta">{option.eta}</span>
        </span>
        <span class="price">{formatPrice(option.priceCents, currency)}</span>
      </label>
    {/each}
  </div>
  <p class="policy"><a href="/policies">Delivery and returns</a>.</p>
</fieldset>

<style>
  .delivery {
    border: none;
    margin: 0 0 20px;
    padding: 0;
  }

  legend {
    font-size: 14px;
    font-weight: 700;
    margin-bottom: 8px;
  }

  .options {
    display: grid;
    gap: 8px;
  }

  .option {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    padding: 10px 14px;
    border: 1.5px solid var(--border);
    background: var(--surface);
    cursor: pointer;
    transition: border-color var(--dur-fast) var(--ease-out);
  }

  .option:hover,
  .option.active {
    border-color: var(--ink);
  }

  .option.active {
    box-shadow: inset 2px 0 0 var(--pop);
  }

  .option input {
    accent-color: var(--ink);
    width: 16px;
    height: 16px;
    margin: 0;
  }

  .copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .copy strong {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.3;
  }

  .eta {
    font-size: 12px;
    color: var(--text-secondary);
  }

  .price {
    font-size: 14px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .policy {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--text-secondary);
  }

  .policy a {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  @media (forced-colors: active) {
    .option {
      border-color: CanvasText;
    }

    .option.active {
      outline: 2px solid Highlight;
      box-shadow: none;
    }
  }
</style>
