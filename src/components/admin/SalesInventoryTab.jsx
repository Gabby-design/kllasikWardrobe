'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Package,
  AlertCircle,
  Search,
  ArrowUpDown,
  Plus,
  Minus,
  Edit3,
  ExternalLink,
  RotateCcw,
  Activity,
  Layers,
  CheckCircle2,
  ShoppingBag,
} from 'lucide-react';

export function SalesInventoryTab({
  products = [],
  orders = [],
  handleQuickStockChange,
  handleOpenEdit,
  formatPrice,
}) {
  // Primary sub-view: 'available' (Available Products) | 'sold' (Sold Products) | 'all' (Combined Overview)
  const [activeView, setActiveView] = useState('available');
  const [salesSearch, setSalesSearch] = useState('');
  const [salesCategoryFilter, setSalesCategoryFilter] = useState('ALL');
  const [salesSort, setSalesSort] = useState('highest-stock'); // 'highest-stock' | 'lowest-stock' | 'most-sold' | 'price-desc' | 'price-asc'

  // Extract unique categories dynamically from products
  const availableCategories = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      const cat = (p.category || '').trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort();
  }, [products]);

  // Aggregate sales & inventory metrics per piece
  const salesInventoryItems = useMemo(() => {
    const salesMap = new Map();

    if (Array.isArray(orders)) {
      orders.forEach((order) => {
        let items = [];
        if (Array.isArray(order?.items)) {
          items = order.items;
        } else if (typeof order?.items === 'string') {
          try {
            items = JSON.parse(order.items);
          } catch {}
        }

        items.forEach((item) => {
          if (!item) return;
          const id = item.id;
          const qty = Number(item.quantity) || 1;
          const price = Number(item.price) || 0;
          if (id) {
            const current = salesMap.get(id) || { soldCount: 0, revenue: 0, ordersCount: 0 };
            current.soldCount += qty;
            current.revenue += qty * price;
            current.ordersCount += 1;
            salesMap.set(id, current);
          }
        });
      });
    }

    return products.map((prod) => {
      const recorded = salesMap.get(prod.id) || { soldCount: 0, revenue: 0, ordersCount: 0 };
      const fallbackSold = Number(prod.soldCount || 0);
      const soldCount = Math.max(recorded.soldCount, fallbackSold);
      const price = Number(prod.price) || 0;
      const revenue = recorded.revenue > 0 ? recorded.revenue : soldCount * price;
      const stock = prod.stock !== undefined ? Math.max(0, Number(prod.stock)) : 10;
      const totalUnits = soldCount + stock;
      const sellThrough = totalUnits > 0 ? Math.round((soldCount / totalUnits) * 100) : 0;

      let status = 'in-stock';
      if (stock === 0) status = 'sold-out';
      else if (stock <= 3) status = 'low-stock';

      return {
        ...prod,
        price,
        soldCount,
        remainingStock: stock,
        revenue,
        sellThrough,
        stockStatus: status,
      };
    });
  }, [products, orders]);

  // High-level KPI metrics
  const kpis = useMemo(() => {
    let totalSold = 0;
    let totalStock = 0;
    let totalRevenue = 0;
    let availableCount = 0;
    let soldOutCount = 0;
    let itemsWithSales = 0;

    salesInventoryItems.forEach((item) => {
      totalSold += item.soldCount;
      totalStock += item.remainingStock;
      totalRevenue += item.revenue;
      if (item.remainingStock > 0) availableCount += 1;
      if (item.remainingStock === 0) soldOutCount += 1;
      if (item.soldCount > 0) itemsWithSales += 1;
    });

    return {
      totalSold,
      totalStock,
      totalRevenue,
      availableCount,
      soldOutCount,
      itemsWithSales,
      totalPieces: salesInventoryItems.length,
    };
  }, [salesInventoryItems]);

  // Filtered and sorted items based on active view, search, and category
  const displayedItems = useMemo(() => {
    return salesInventoryItems
      .filter((item) => {
        // View filtering
        if (activeView === 'available') {
          // Available clothes: must have stock > 0
          if (item.remainingStock <= 0) return false;
        } else if (activeView === 'sold') {
          // Sold clothes view: show pieces with sales if any exist, otherwise show all pieces to monitor sales
          if (kpis.itemsWithSales > 0 && item.soldCount <= 0) return false;
        }

        // Category filter
        if (salesCategoryFilter !== 'ALL') {
          if ((item.category || '').toLowerCase().trim() !== salesCategoryFilter.toLowerCase().trim()) {
            return false;
          }
        }

        // Search query
        if (salesSearch.trim()) {
          const q = salesSearch.toLowerCase();
          const titleMatch = (item.title || '').toLowerCase().includes(q);
          const catMatch = (item.category || '').toLowerCase().includes(q);
          return titleMatch || catMatch;
        }

        return true;
      })
      .sort((a, b) => {
        if (salesSort === 'most-sold') return b.soldCount - a.soldCount;
        if (salesSort === 'highest-stock') return b.remainingStock - a.remainingStock;
        if (salesSort === 'lowest-stock') return a.remainingStock - b.remainingStock;
        if (salesSort === 'price-desc') return b.price - a.price;
        if (salesSort === 'price-asc') return a.price - b.price;
        return 0;
      });
  }, [salesInventoryItems, activeView, salesCategoryFilter, salesSearch, salesSort, kpis.itemsWithSales]);

  const resetFilters = () => {
    setSalesSearch('');
    setSalesCategoryFilter('ALL');
    setSalesSort(activeView === 'sold' ? 'most-sold' : 'highest-stock');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Main Sub-View Switcher */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 border border-black/[0.04] shadow-[0_8px_24px_rgba(17,17,17,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-lg sm:text-xl text-[#111111]">
              Inventory &amp; Sales Dashboard
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Monitor available clothes, prices, sold quantities, and stock left.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-full">
              {kpis.totalPieces} Pieces Total
            </span>
          </div>
        </div>

        {/* PRIMARY VIEW SELECTOR PILLS (Mobile & Tablet Friendly) */}
        <div className="flex items-center gap-2 bg-[#EDEDEF]/70 p-1.5 rounded-full w-full sm:w-fit overflow-x-auto">
          {/* View 1: Available Clothes */}
          <button
            type="button"
            onClick={() => {
              setActiveView('available');
              setSalesSort('highest-stock');
            }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeView === 'available'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-gray-600 hover:text-[#111111]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Available Clothes ({kpis.availableCount})</span>
          </button>

          {/* View 2: Sold Clothes */}
          <button
            type="button"
            onClick={() => {
              setActiveView('sold');
              setSalesSort('most-sold');
            }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeView === 'sold'
                ? 'bg-[#7C3AED] text-white shadow-md'
                : 'text-gray-600 hover:text-[#111111]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Sold Clothes ({kpis.totalSold} sold)</span>
          </button>

          {/* View 3: All Products Overview */}
          <button
            type="button"
            onClick={() => {
              setActiveView('all');
              setSalesSort('most-sold');
            }}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeView === 'all'
                ? 'bg-[#111111] text-white shadow-md'
                : 'text-gray-600 hover:text-[#111111]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Catalog ({kpis.totalPieces})</span>
          </button>
        </div>
      </div>

      {/* KPI Cards: 2x2 on Mobile, 4x1 on Desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Available Pieces */}
        <div
          onClick={() => {
            setActiveView('available');
            setSalesSort('highest-stock');
          }}
          className={`rounded-[20px] p-4 sm:p-5 border transition-all cursor-pointer flex flex-col justify-between ${
            activeView === 'available'
              ? 'bg-emerald-50/60 border-emerald-300 shadow-sm'
              : 'bg-white border-black/[0.04] shadow-[0_4px_16px_rgba(17,17,17,0.03)] hover:shadow-md'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">Available Clothes</span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="text-2xl sm:text-3xl font-black text-emerald-600">
              {kpis.totalStock}
            </span>
            <span className="text-[11px] text-gray-400 block mt-0.5 font-medium">
              {kpis.availableCount} styles ready to ship
            </span>
          </div>
        </div>

        {/* Card 2: Units Sold */}
        <div
          onClick={() => {
            setActiveView('sold');
            setSalesSort('most-sold');
          }}
          className={`rounded-[20px] p-4 sm:p-5 border transition-all cursor-pointer flex flex-col justify-between ${
            activeView === 'sold'
              ? 'bg-[#EDE9FE]/60 border-[#7C3AED]/40 shadow-sm'
              : 'bg-white border-black/[0.04] shadow-[0_4px_16px_rgba(17,17,17,0.03)] hover:shadow-md'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">Clothes Sold</span>
            <span className="p-2 rounded-xl bg-[#EDE9FE] text-[#7C3AED]">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="text-2xl sm:text-3xl font-black text-[#7C3AED]">
              {kpis.totalSold}
            </span>
            <span className="text-[11px] text-gray-400 block mt-0.5 font-medium">
              Total units ordered
            </span>
          </div>
        </div>

        {/* Card 3: Total Sales Revenue */}
        <div className="bg-white rounded-[20px] p-4 sm:p-5 border border-black/[0.04] shadow-[0_4px_16px_rgba(17,17,17,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">Total Sales Value</span>
            <span className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="text-xl sm:text-2xl font-black text-[#111111] truncate block">
              {formatPrice ? formatPrice(kpis.totalRevenue) : `₦${kpis.totalRevenue.toLocaleString()}`}
            </span>
            <span className="text-[11px] text-gray-400 block mt-0.5 font-medium">
              Gross order revenue
            </span>
          </div>
        </div>

        {/* Card 4: Sold Out & Restock Notice */}
        <div className="bg-white rounded-[20px] p-4 sm:p-5 border border-black/[0.04] shadow-[0_4px_16px_rgba(17,17,17,0.03)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">Sold Out Pieces</span>
            <span className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="text-2xl sm:text-3xl font-black text-rose-600">
              {kpis.soldOutCount}
            </span>
            <span className="text-[11px] text-gray-400 block mt-0.5 font-medium">
              {kpis.soldOutCount === 0 ? 'All styles in stock' : 'Requires restock'}
            </span>
          </div>
        </div>
      </div>

      {/* Notice when viewing Sold category and no orders exist yet */}
      {activeView === 'sold' && kpis.totalSold === 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <p className="font-bold">No orders recorded in database yet</p>
            <p className="mt-0.5 text-amber-800">
              All <strong>{kpis.availableCount}</strong> clothing pieces are currently in stock. As customer orders are placed, this section will automatically record units sold, individual item prices, and gross sales revenue.
            </p>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-[24px] p-4 sm:p-5 border border-black/[0.04] shadow-[0_4px_16px_rgba(17,17,17,0.03)] space-y-3">
        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={salesSearch}
              onChange={(e) => setSalesSearch(e.target.value)}
              placeholder="Search clothes by title or category..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 hover:bg-gray-100/80 focus:bg-white border border-transparent focus:border-[#7C3AED]/30 rounded-full text-xs font-semibold text-[#111111] transition-all outline-none"
            />
            {salesSearch && (
              <button
                type="button"
                onClick={() => setSalesSearch('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold"
              >
                Clear
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            <span className="text-xs font-bold text-gray-400 flex items-center gap-1 shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort:
            </span>
            <select
              value={salesSort}
              onChange={(e) => setSalesSort(e.target.value)}
              className="bg-gray-50 border border-black/[0.06] text-xs font-bold text-[#111111] rounded-full px-3.5 py-2 outline-none focus:border-[#7C3AED] transition-all cursor-pointer w-full sm:w-auto"
            >
              <option value="highest-stock">Highest Stock Left</option>
              <option value="lowest-stock">Lowest Stock First</option>
              <option value="most-sold">Most Sold</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="price-asc">Price: Low to High</option>
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1 border-t border-black/[0.04] pt-3">
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
            <Layers className="w-3 h-3" />
            Category:
          </span>

          <button
            type="button"
            onClick={() => setSalesCategoryFilter('ALL')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
              salesCategoryFilter === 'ALL'
                ? 'bg-[#7C3AED] text-white'
                : 'bg-gray-50 text-gray-500 hover:text-[#111111]'
            }`}
          >
            All
          </button>

          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSalesCategoryFilter(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                salesCategoryFilter === cat
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-gray-50 text-gray-500 hover:text-[#111111]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main List Section */}
      {displayedItems.length === 0 ? (
        <div className="bg-white rounded-[24px] p-12 text-center border border-black/[0.04] shadow-[0_8px_24px_rgba(17,17,17,0.04)]">
          <Package className="w-10 h-10 mx-auto mb-3 text-gray-300" />
          <h4 className="font-bold text-base text-[#111111]">
            {activeView === 'sold' && kpis.totalSold === 0
              ? 'No Sold Clothes Yet'
              : 'No clothes match this filter'}
          </h4>
          <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
            {activeView === 'sold' && kpis.totalSold === 0
              ? 'All clothing pieces are currently in stock. Check the Available Clothes tab.'
              : 'Try clearing your search query or switching categories.'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-[#111111] px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Section Sub-Header */}
          <div className="flex items-center justify-between px-1">
            <h4 className="font-extrabold text-sm text-[#111111] uppercase tracking-wider flex items-center gap-2">
              {activeView === 'available' && (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>Available Clothes List ({displayedItems.length})</span>
                </>
              )}
              {activeView === 'sold' && (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED]" />
                  <span>Sold Clothes &amp; Performance ({displayedItems.length})</span>
                </>
              )}
              {activeView === 'all' && (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-gray-900" />
                  <span>Complete Inventory &amp; Sales ({displayedItems.length})</span>
                </>
              )}
            </h4>
            <span className="text-xs font-semibold text-gray-400">
              Showing {displayedItems.length} items
            </span>
          </div>

          {/* MOBILE & TABLET CARD LIST (Optimized for phone touch, block on mobile/tablet) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3.5">
            {displayedItems.map((item) => {
              const displayImage =
                item.image ||
                (Array.isArray(item.colors) && item.colors[0]?.image) ||
                '/placeholder.png';

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-[22px] border border-black/[0.04] p-4 shadow-[0_4px_16px_rgba(17,17,17,0.03)] hover:shadow-md transition-all flex flex-col justify-between"
                >
                  {/* Top: Thumbnail, Title, Price, Category */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl bg-[#EDEDEF] overflow-hidden shrink-0 border border-black/[0.03] relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={displayImage}
                        alt={item.title}
                        className="w-full h-full object-cover object-center"
                        loading="lazy"
                      />
                      {item.tag && (
                        <span className="absolute bottom-1 left-1 bg-black/75 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                          {item.tag}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 truncate">
                          {item.category || 'Garment'}
                        </span>

                        {/* Status Badge */}
                        {item.stockStatus === 'sold-out' && (
                          <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full font-bold text-[10px] shrink-0">
                            Sold Out
                          </span>
                        )}
                        {item.stockStatus === 'low-stock' && (
                          <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-bold text-[10px] shrink-0">
                            Low Stock
                          </span>
                        )}
                        {item.stockStatus === 'in-stock' && (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-bold text-[10px] shrink-0">
                            In Stock
                          </span>
                        )}
                      </div>

                      <h4 className="font-bold text-sm text-[#111111] truncate mt-0.5" title={item.title}>
                        {item.title}
                      </h4>

                      {/* Selling Price */}
                      <p className="text-base font-black text-[#7C3AED] mt-1">
                        {formatPrice ? formatPrice(item.price) : `₦${item.price.toLocaleString()}`}
                      </p>

                      <span className="text-[11px] text-gray-400 font-mono block">
                        ID: {item.id}
                      </span>
                    </div>
                  </div>

                  {/* Middle: Metrics Grid (Available Stock vs Units Sold) */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-black/[0.04]">
                    {/* Available Left Box */}
                    <div className="bg-[#EDEDEF]/40 rounded-xl p-2.5">
                      <span className="text-[11px] font-semibold text-gray-500 block">
                        Available Left
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span
                          className={`text-base font-black ${
                            item.remainingStock === 0
                              ? 'text-rose-600'
                              : item.remainingStock <= 3
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {item.remainingStock}
                        </span>
                        <span className="text-[11px] text-gray-400 font-medium">in stock</span>
                      </div>
                      <span className="text-[10px] font-medium text-gray-400 block mt-0.5">
                        {item.remainingStock === 0 ? 'Out of stock' : 'Ready to ship'}
                      </span>
                    </div>

                    {/* Sold Quantity Box */}
                    <div className="bg-[#EDEDEF]/40 rounded-xl p-2.5">
                      <span className="text-[11px] font-semibold text-gray-500 block">
                        Clothes Sold
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-base font-black text-[#111111]">
                          {item.soldCount}
                        </span>
                        <span className="text-[11px] text-gray-400 font-medium">sold</span>
                      </div>
                      <span className="text-[10px] font-bold text-[#7C3AED] block mt-0.5 truncate">
                        {formatPrice ? formatPrice(item.revenue) : `₦${item.revenue.toLocaleString()}`} rev
                      </span>
                    </div>
                  </div>

                  {/* Bottom: Quick 1-Tap Stock Adjuster & Action Buttons */}
                  <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-black/[0.04]">
                    {/* Quick Stock Controls (+ / -) */}
                    <div className="flex items-center gap-1.5 bg-gray-100 rounded-full p-1">
                      <button
                        type="button"
                        onClick={() => handleQuickStockChange(item, Math.max(0, item.remainingStock - 1))}
                        disabled={item.remainingStock <= 0}
                        title="Reduce stock by 1"
                        className="w-7 h-7 rounded-full bg-white hover:bg-gray-200 text-[#111111] flex items-center justify-center transition-all disabled:opacity-30 disabled:pointer-events-none cursor-pointer shadow-2xs"
                      >
                        <Minus className="w-3 h-3" />
                      </button>

                      <span className="px-2 text-xs font-black font-mono text-[#111111] min-w-[28px] text-center">
                        {item.remainingStock}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleQuickStockChange(item, item.remainingStock + 1)}
                        title="Increase stock by 1"
                        className="w-7 h-7 rounded-full bg-white hover:bg-gray-200 text-[#111111] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="inline-flex items-center gap-1 bg-[#111111] hover:bg-black text-white text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer shadow-2xs"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <Link
                        href={`/product/${item.id}`}
                        target="_blank"
                        className="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-[#111111] flex items-center justify-center transition-all"
                        title="View Live Page"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DESKTOP PERFORMANCE TABLE (Spacious & Clean for Larger Screens) */}
          <div className="hidden lg:block bg-white rounded-[24px] border border-black/[0.04] p-6 shadow-[0_8px_24px_rgba(17,17,17,0.04)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-gray-400 font-extrabold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Clothing Piece</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Selling Price</th>
                    <th className="py-3 px-4 text-center">Available Stock</th>
                    <th className="py-3 px-4 text-center">Units Sold</th>
                    <th className="py-3 px-4">Total Revenue</th>
                    <th className="py-3 px-4">Stock Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04]">
                  {displayedItems.map((item) => {
                    const displayImage =
                      item.image ||
                      (Array.isArray(item.colors) && item.colors[0]?.image) ||
                      '/placeholder.png';

                    return (
                      <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                        {/* Piece */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-[#EDEDEF] overflow-hidden shrink-0 border border-black/[0.03]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={displayImage}
                                alt={item.title}
                                className="w-full h-full object-cover object-center"
                                loading="lazy"
                              />
                            </div>
                            <div className="min-w-0 max-w-xs">
                              <span className="font-bold text-[#111111] truncate block text-sm">
                                {item.title}
                              </span>
                              <span className="text-[11px] text-gray-400 font-mono">
                                ID: {item.id}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3.5 px-4">
                          <span className="bg-gray-100 text-gray-700 font-bold px-2.5 py-1 rounded-full text-[11px]">
                            {item.category || 'Garment'}
                          </span>
                        </td>

                        {/* Price */}
                        <td className="py-3.5 px-4 font-black text-[#111111] text-sm">
                          {formatPrice ? formatPrice(item.price) : `₦${item.price.toLocaleString()}`}
                        </td>

                        {/* Available Stock with +/- Quick Adjuster */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="inline-flex items-center gap-1.5 bg-gray-100 rounded-full p-1">
                            <button
                              type="button"
                              onClick={() => handleQuickStockChange(item, Math.max(0, item.remainingStock - 1))}
                              disabled={item.remainingStock <= 0}
                              title="Decrease stock by 1"
                              className="w-6 h-6 rounded-full bg-white hover:bg-gray-200 text-[#111111] flex items-center justify-center transition-all disabled:opacity-30 disabled:pointer-events-none cursor-pointer shadow-2xs"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>

                            <span
                              className={`px-2 text-xs font-black font-mono min-w-[28px] text-center ${
                                item.remainingStock === 0
                                  ? 'text-rose-600'
                                  : item.remainingStock <= 3
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                              }`}
                            >
                              {item.remainingStock}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleQuickStockChange(item, item.remainingStock + 1)}
                              title="Increase stock by 1"
                              className="w-6 h-6 rounded-full bg-white hover:bg-gray-200 text-[#111111] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </td>

                        {/* Units Sold */}
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-flex items-center gap-1 bg-[#EDE9FE] text-[#7C3AED] font-extrabold px-3 py-1 rounded-full text-xs">
                            <TrendingUp className="w-3 h-3" />
                            {item.soldCount} sold
                          </span>
                        </td>

                        {/* Gross Revenue */}
                        <td className="py-3.5 px-4 font-bold text-[#7C3AED] text-sm">
                          {formatPrice ? formatPrice(item.revenue) : `₦${item.revenue.toLocaleString()}`}
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-4">
                          {item.stockStatus === 'sold-out' && (
                            <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-full font-bold text-[10px]">
                              Sold Out
                            </span>
                          )}
                          {item.stockStatus === 'low-stock' && (
                            <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full font-bold text-[10px]">
                              Low Stock ({item.remainingStock})
                            </span>
                          )}
                          {item.stockStatus === 'in-stock' && (
                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full font-bold text-[10px]">
                              In Stock
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="inline-flex items-center gap-1 bg-[#111111] hover:bg-black text-white text-xs font-bold px-3 py-1.5 rounded-full transition-all cursor-pointer shadow-2xs"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>

                            <Link
                              href={`/product/${item.id}`}
                              target="_blank"
                              className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-[#111111] transition-all"
                              title="View on Storefront"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
