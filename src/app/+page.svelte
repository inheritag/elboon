<script lang="ts">
  import { goto } from '$app/navigation';
  import { navigating } from '$app/state';
  import { pageTokens } from '../domain/paging';
  import PriceTag from './PriceTag.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();

  let loadingCatalog = $derived(navigating?.to?.url.pathname === '/');
  let categoryLabel = $derived(data.categoryLabel ?? data.category);
  let showCategories = $derived(
    data.categories.length > 0 && (data.total > 0 || Boolean(data.category) || Boolean(data.q) || loadingCatalog)
  );
  let showCampaign = $derived(!data.category && !data.q && data.page === 1 && !loadingCatalog && Boolean(data.hero));
  let sectionTitle = $derived(data.q ? 'Search' : data.category ? (categoryLabel ?? data.category) : 'Everything');
  let pagerTokens = $derived(pageTokens(data.page, data.pages));

  function catalogHref(opts: { category?: string | null; q?: string; page?: number; sort?: string } = {}): string {
    const category = opts.category === undefined ? data.category : opts.category;
    const q = opts.q === undefined ? data.q : opts.q;
    const sort = opts.sort === undefined ? data.sort : opts.sort;
    const page = opts.page ?? 1;
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (q) params.set('q', q);
    if (q && sort && sort !== 'featured') params.set('sort', sort);
    if (page > 1) params.set('page', String(page));
    const query = params.toString();
    return query ? `/?${query}` : '/';
  }

  function onSort(event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value;
    void goto(catalogHref({ sort: value, page: 1 }));
  }

  /** Keep the current category in the rail without scrolling the page. */
  function showCurrent(node: HTMLElement, _category: string | null) {
    const run = () => {
      const current = node.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current) return;
      const rail = node.getBoundingClientRect();
      const item = current.getBoundingClientRect();
      if (item.left < rail.left + 8 || item.right > rail.right - 28) {
        node.scrollLeft += item.left - rail.left - 16;
      }
    };
    const id = requestAnimationFrame(run);
    return {
      update() {
        requestAnimationFrame(run);
      },
      destroy() {
        cancelAnimationFrame(id);
      }
    };
  }

</script>

{#snippet sortControl()}
  <label class="sort">
    <span class="sr-only">Sort</span>
    <select aria-label="Sort" value={data.sort} onchange={onSort}>
      <option value="featured">Featured</option>
      <option value="price-asc">Price: low to high</option>
      <option value="price-desc">Price: high to low</option>
      <option value="name">Name</option>
    </select>
  </label>
{/snippet}

{#snippet card(product: PageData['products'][number])}
  <a class="product-card" href="/product/{product.id}">
    <div class="thumb photo-frame">
      <div class="photo-clip">
        {#if product.imageUrl}
          <img src={product.imageUrl} alt={product.name} />
          {#if product.altImageUrl}
            <img class="alt" src={product.altImageUrl} alt="" />
          {/if}
        {:else}
          <div class="image-placeholder"></div>
        {/if}
      </div>
    </div>
    <div class="product-card-body">
      <h3>{product.name}</h3>
      <p class="meta">
        <span class="price">
          <PriceTag
            cents={product.priceCents}
            currency={product.currency}
            wasCents={product.wasCents}
            percent={product.discountPercent}
            prefix={product.priceMaxCents > product.priceCents ? 'From' : ''}
          />
        </span>
        {#if product.offerEnabled}<span class="offer-word">Offer</span>{/if}
      </p>
      {#if product.choices.length > 0}
        <p class="choices">
          {product.choices.slice(0, 4).join(' · ')}{#if product.choices.length > 4}
            +{product.choices.length - 4}{/if}
        </p>
      {/if}
      {#if product.colors.length > 0}
        <p class="dots" aria-label="Colours">
          {#each product.colors as color}
            <span class="dot" style="background:{color.hex}" title={color.name}></span>
          {/each}
        </p>
      {/if}
      {#if product.outOfStock}
        <p class="badge badge-out"><span aria-hidden="true">🚫</span>{' '}Temporarily out of stock</p>
      {:else if product.remainingQty !== null}
        <p class="badge badge-low-stock">Only {product.remainingQty} left</p>
      {/if}
    </div>
  </a>
{/snippet}

{#if showCampaign && data.hero}
  <a
    class="campaign container"
    style="--photo-w: {data.hero.width}px; --photo-h: {data.hero.height}px"
    data-hero
    href={data.hero.href}
  >
    <div class="campaign-copy">
      <p>Offers on selected items</p>
      <h1>Shop everything. <br />Haggle when it counts.</h1>
    </div>
    <img
      class="photo"
      src={data.hero.imageUrl}
      alt=""
      width={data.hero.width}
      height={data.hero.height}
    />
  </a>
{:else if !data.category && !data.q && !loadingCatalog}
  <section class="hero-plain" data-hero>
    <div class="container">
      <p>Offers on selected items</p>
      <h1>Shop everything. <br />Haggle when it counts.</h1>
    </div>
  </section>
{/if}

{#if showCategories}
<div class="category-bar">
  <div class="container">
  <nav class="categories" aria-label="Categories" use:showCurrent={data.category}>
    <a
      href={catalogHref({ category: null, page: 1 })}
      class:active={!data.category}
      aria-current={!data.category ? 'page' : undefined}>All</a
    >
    {#each data.nav.top as category}
      <a
        href={catalogHref({ category: category.slug, page: 1 })}
        class:active={data.trail.includes(category.slug)}
        aria-current={data.category === category.slug ? 'page' : undefined}>{category.label}</a
      >
    {/each}
  </nav>
  {#each data.nav.levels as level}
    <nav class="categories sub" aria-label={level.allLabel} use:showCurrent={data.category}>
      <a
        href={catalogHref({ category: level.parentSlug, page: 1 })}
        class:active={data.category === level.parentSlug}
        aria-current={data.category === level.parentSlug ? 'page' : undefined}>{level.allLabel}</a
      >
      {#each level.items as category}
        <a
          href={catalogHref({ category: category.slug, page: 1 })}
          class:active={data.trail.includes(category.slug)}
          aria-current={data.category === category.slug ? 'page' : undefined}>{category.label}</a
        >
      {/each}
    </nav>
  {/each}
  </div>
</div>
{/if}

{#if loadingCatalog}
  <section class="shop container">
    <div class="grid">
      {#each Array(6) as _}
        <div class="product-card skel" aria-hidden="true">
          <div class="image-placeholder"></div>
          <div class="product-card-body">
            <div class="skel-line"></div>
            <div class="skel-line short"></div>
          </div>
        </div>
      {/each}
    </div>
  </section>
{:else}
  <section class="shop container">
    {#if data.total > 0 && (data.category || data.q)}
      <div class="section-head">
        <h2>{sectionTitle}</h2>
        <div class="head-tools">
          <p class="count">
            {data.total}
            {data.total === 1 ? 'item' : 'items'}{#if data.pages > 1}
              · page {data.page} of {data.pages}{/if}
          </p>
          {#if data.q}
            <a class="clear-search" href={catalogHref({ q: '', page: 1 })}>Clear</a>
            {@render sortControl()}
          {/if}
        </div>
      </div>
    {/if}
    <div class="grid">
      {#if data.products.length > 0}
        {#each data.products as product}
          {@render card(product)}
        {/each}
      {:else}
        <div class="empty">
          {#if data.q}
            <p>Nothing matches “{data.q}”{categoryLabel ? ` in ${categoryLabel}` : ''}.</p>
          {:else if data.category}
            <p>Nothing listed in {categoryLabel ?? 'this category'} yet.</p>
          {:else}
            <p>Nothing for sale yet.</p>
          {/if}
          {#if data.category || data.q}
            <a class="btn btn-primary" href="/">Browse all</a>
          {/if}
        </div>
      {/if}
    </div>
    {#if data.pages > 1}
      <nav class="pager" aria-label="Catalogue pages">
        {#each pagerTokens as token}
          {#if token === '…'}
            <span class="ellipsis" aria-hidden="true">…</span>
          {:else if token === data.page}
            <span class="page-item current" aria-current="page">{token}</span>
          {:else}
            <a class="page-item" href={catalogHref({ page: token })} aria-label="Page {token}">{token}</a>
          {/if}
        {/each}
      </nav>
    {/if}
  </section>
{/if}

<style>
  .campaign {
    --frame: 360px;
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    align-items: center;
    column-gap: clamp(16px, 4vw, 64px);
    padding-top: 28px;
    padding-bottom: 12px;
    color: inherit;
    text-decoration: none;
  }

  .campaign .photo {
    display: block;
    justify-self: end;
    width: min(100%, var(--photo-w), calc(var(--frame) * var(--photo-w) / var(--photo-h)));
    height: auto;
    min-width: 0;
  }

  .campaign-copy {
    min-width: 0;
  }

  .campaign-copy p,
  .hero-plain p {
    margin-bottom: 10px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .campaign-copy p {
    color: var(--text-secondary);
  }

  .campaign h1,
  .hero-plain h1 {
    max-width: 16ch;
    font-size: 32px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1.05;
  }

  .campaign h1 {
    max-width: none;
    color: var(--text-primary);
  }

  .hero-plain {
    padding: 36px 0 4px;
  }

  .hero-plain p {
    color: var(--text-secondary);
  }

  .hero-plain h1 {
    color: var(--text-primary);
  }

  .section-head h2 {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.02em;
    text-transform: none;
    line-height: 1.2;
  }

  .category-bar {
    position: sticky;
    top: var(--header-h);
    z-index: 20;
    background: var(--bg);
    border-bottom: 1px solid var(--border);
  }

  .categories {
    display: flex;
    gap: 0;
    padding: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-color: #cfcfcf transparent;
    touch-action: pan-x pan-y;
    scroll-snap-type: x proximity;
    mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent);
  }

  .categories.sub {
    padding-top: 0;
  }

  .categories::-webkit-scrollbar {
    height: 4px;
  }

  .categories::-webkit-scrollbar-thumb {
    background: #cfcfcf;
  }

  .categories::after {
    content: '';
    flex: 0 0 36px;
  }

  .categories a {
    flex: 0 0 auto;
    scroll-snap-align: start;
    padding: 14px 0 11px;
    margin-right: 28px;
    border: none;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    background: none;
    white-space: nowrap;
    letter-spacing: 0;
    text-transform: none;
    font-size: 14px;
    font-weight: 400;
    color: var(--text-secondary);
  }

  .categories.sub a {
    font-size: 13px;
  }

  .categories a:hover {
    color: inherit;
  }

  .categories a.active,
  .categories a.active:hover {
    color: var(--text-primary);
    font-weight: 600;
    border-bottom-color: var(--pop);
  }

  .shop {
    padding-top: 0;
    padding-bottom: 72px;
  }

  .section-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 10px 16px;
    margin-top: 20px;
    padding-bottom: 0;
    border-bottom: none;
  }

  .head-tools {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 12px 16px;
  }

  .clear-search {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .sort {
    min-width: 0;
  }

  .sort select {
    max-width: 100%;
    height: 40px;
    padding: 0 12px;
    border: 1px solid var(--ink);
    border-radius: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    opacity: 0.5;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 36px 16px;
    padding-top: 20px;
  }

  .count {
    margin: 0;
    font-size: 13px;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    color: var(--text-secondary);
  }

  .pager {
    display: flex;
    justify-content: center;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 32px;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }

  .page-item {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 38px;
    height: 38px;
    padding: 0 8px;
    border-bottom: 2px solid transparent;
    font-weight: 500;
    color: var(--text-secondary);
    text-decoration: none;
  }

  a.page-item:hover {
    color: var(--ink);
  }

  .page-item.current {
    color: var(--ink);
    font-weight: 700;
    border-bottom-color: var(--pop);
  }

  .ellipsis {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 24px;
    height: 38px;
    color: var(--text-muted);
    user-select: none;
  }

  .choices {
    margin: 8px 0 0;
    color: var(--text-secondary);
    font-size: 12px;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .product-card {
    position: relative;
    color: inherit;
  }

  .product-card:hover {
    color: inherit;
  }

  @media (hover: hover) and (pointer: fine) {
    .product-card:hover .product-card-body h3 {
      text-decoration: underline;
      text-decoration-color: color-mix(in srgb, var(--ink) 45%, transparent);
      text-underline-offset: 3px;
    }
  }

  .thumb {
    position: relative;
  }

  .product-card img,
  .image-placeholder {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    background: var(--bg-subtle);
  }

  .product-card-body {
    padding: 12px 0 0;
  }

  .product-card-body h3 {
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    min-height: 2.7em;
  }

  .meta {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    margin-top: 8px;
  }

  .price {
    font-weight: 600;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    color: var(--text-primary);
    margin: 0;
  }

  .offer-word {
    flex: none;
    color: var(--accent);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .dots {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--text-primary) 25%, transparent);
  }

  .product-card-body .badge {
    margin-top: 8px;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink);
  }

  .empty {
    grid-column: 1 / -1;
    padding: 28px 0 48px;
    color: var(--text-secondary);
    max-width: 42ch;
  }

  .empty .btn {
    margin-top: 14px;
    width: auto;
  }

  .skel {
    pointer-events: none;
  }

  .skel .image-placeholder {
    background: var(--bg-subtle);
  }

  .skel-line {
    height: 14px;
    margin-top: 10px;
    background: var(--bg-subtle);
    border-radius: 4px;
  }

  .skel-line.short {
    width: 40%;
  }

  @media (min-width: 760px) {
    .campaign h1,
    .hero-plain h1 {
      font-size: clamp(32px, 4.2vw, 40px);
    }

    .grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 40px 20px;
      padding-top: 24px;
    }
  }

  @media (min-width: 1280px) {
    .campaign {
      --frame: 480px;
      padding-top: 36px;
      padding-bottom: 8px;
    }

    .campaign h1,
    .hero-plain h1 {
      max-width: 14ch;
      font-size: 48px;
      line-height: 1;
      letter-spacing: -0.035em;
    }

    .campaign h1 {
      max-width: none;
      font-size: 44px;
    }

    .hero-plain {
      padding: 56px 0 8px;
    }

    .categories a {
      margin-right: 36px;
    }

    .shop {
      padding-bottom: 80px;
    }

    .grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 48px 24px;
      padding-top: 28px;
    }
  }

  @media (min-width: 1536px) {
    .campaign h1 {
      font-size: 48px;
    }

    .grid {
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    }
  }

  @media (max-width: 720px) {
    .campaign {
      --frame: clamp(132px, 40vw, 188px);
      grid-template-columns: minmax(0, 1fr) minmax(0, 0.92fr);
      column-gap: 12px;
      padding-top: 16px;
      padding-bottom: 4px;
    }

    .campaign-copy {
      display: contents;
    }

    .campaign-copy p {
      grid-column: 1 / -1;
      letter-spacing: 0.08em;
    }

    .campaign h1 {
      grid-column: 1;
      grid-row: 2;
      font-size: clamp(20px, 5.8vw, 26px);
      max-width: none;
    }

    .campaign .photo {
      grid-column: 2;
      grid-row: 2;
    }

    .empty .btn {
      width: 100%;
    }

    .sort select {
      font-size: 16px;
    }

    .pager .page-item {
      min-width: 44px;
      height: 44px;
    }

    .category-bar {
      position: static;
    }
  }

  @media (max-height: 680px) {
    .category-bar {
      position: static;
    }
  }

  @media (max-width: 640px) {
    .head-tools {
      flex: 1 1 220px;
      justify-content: flex-end;
    }
  }

  @media (max-width: 520px) {
    .empty {
      grid-column: 1 / -1;
    }
  }

  @media (forced-colors: active) {
    .campaign h1,
    .campaign-copy p,
    .hero-plain h1,
    .hero-plain p {
      color: CanvasText;
    }

    .campaign {
      border: 1px solid CanvasText;
    }

    .offer-word {
      color: CanvasText;
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .category-bar {
      background: Canvas;
      border-bottom-color: CanvasText;
    }

    .categories {
      mask-image: none;
    }

    .categories a {
      background: Canvas;
      color: CanvasText;
      border: none;
      border-bottom: 1px solid transparent;
    }

    .categories a.active,
    .categories a.active:hover {
      color: CanvasText;
      border-bottom: 2px solid CanvasText;
      font-weight: 800;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .pager .page-item.current {
      color: CanvasText;
      border-bottom-color: CanvasText;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .product-card:hover {
      transform: none;
    }
  }
</style>
