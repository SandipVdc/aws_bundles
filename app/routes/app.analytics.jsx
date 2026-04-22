import { json } from "@remix-run/node";
import prisma from "../db.server.js";
import shopify from "../shopify.server";
import { computeMonthlyRevenueChartData } from "../utils/orderMetrics.server.js";
import React, { useState, useEffect } from 'react';
import { useLoaderData, useFetcher } from "@remix-run/react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';


export async function loader({ request }) {
  try {
    const { admin, session } = await shopify.authenticate.admin(request);
    const shop = session?.shop;
    if (!shop) {
      return json({ error: "Shop not found" }, { status: 401 });
    }

    // Get shop currency
    let shopCurrency = 'USD';
    try {
      const shopResponse = await admin.graphql(`
        query {
          shop {
            currencyCode
          }
        }
      `);
      const shopData = await shopResponse.json();
      shopCurrency = shopData?.data?.shop?.currencyCode || 'USD';
    } catch (error) {
      console.error('Error fetching shop currency:', error);
    }

    // Fetch bundle collections with bundles
    const bundleCollections = await prisma.bundleCollection.findMany({
      where: { shop },
      include: {
        bundles: {
          select: {
            id: true,
            title: true,
            status: true,
            createdAt: true,
            shopifyBundleProductId: true,
            bundleType: true,
            bundleAiProduct: true,
            products: { select: { shopifyId: true } },
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Fetch break collections with breaks
    const breakCollections = await prisma.breakCollection.findMany({
      where: { shop },
      include: {
        breaks: {
          select: {
            id: true,
            title: true,
            status: true,
            createdAt: true,
            shopifyBreakProductId: true,
            products: { select: { shopifyId: true } },
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Helper: treat Active (case-insensitive) as active for calculations
    const isActiveStatus = (s) => (String(s || '').toLowerCase() === 'active');

    // Calculate analytics for bundle collections
    const bundleAnalytics = bundleCollections.map(bc => {
      const activeBundles = bc.bundles.filter(b => isActiveStatus(b.status)).length;
      const totalBundles = bc.bundles.length;
      const selectedItemsCount = Array.isArray(bc.selectedItems) ? bc.selectedItems.length : 0;
      
      let placementText = '';
      if (bc.placement === 'selectedProducts') {
        placementText = `Selected products (${selectedItemsCount})`;
      } else if (bc.placement === 'allProducts') {
        placementText = 'All products';
      } else {
        placementText = `All products but selected (${selectedItemsCount})`;
      }

      return {
        id: bc.id,
        title: bc.title,
        type: 'Bundle Collection',
        placement: placementText,
        totalBundles,
        activeBundles,
        inactiveBundles: totalBundles - activeBundles,
        createdAt: bc.createdAt,
        status: activeBundles > 0 ? 'Active' : 'Inactive',
      };
    });

    // Calculate analytics for break collections
    const breakAnalytics = breakCollections.map(bc => {
      const activeBreaks = bc.breaks.filter(b => isActiveStatus(b.status)).length;
      const totalBreaks = bc.breaks.length;
      const selectedItemsCount = Array.isArray(bc.selectedItems) ? bc.selectedItems.length : 0;
      
      let placementText = '';
      if (bc.placement === 'selectedProducts') {
        placementText = `Selected products (${selectedItemsCount})`;
      } else if (bc.placement === 'allProducts') {
        placementText = 'All products';
      } else {
        placementText = `All products but selected (${selectedItemsCount})`;
      }

      return {
        id: bc.id,
        title: bc.title,
        type: 'Break Collection',
        placement: placementText,
        totalBreaks,
        activeBreaks,
        inactiveBreaks: totalBreaks - activeBreaks,
        createdAt: bc.createdAt,
        status: activeBreaks > 0 ? 'Active' : 'Inactive',
      };
    });

    // Calculate trend data for charts
    const bundleTrendData = calculateTrendData(bundleCollections, 'bundles');
    const breakTrendData = calculateTrendData(breakCollections, 'breaks');
    
    // Calculate monthly growth data for line graphs
    const bundleMonthlyData = calculateMonthlyGrowthData(bundleCollections, 'bundles');
    const breakMonthlyData = calculateMonthlyGrowthData(breakCollections, 'breaks');
    
    // Calculate monthly revenue data
    const monthlyRevenueData = await computeMonthlyRevenueChartData(
      admin,
      bundleCollections,
      breakCollections,
    );

    // Get direct counts from Prisma for accurate totals
    const [
      totalBundleCollectionsCount,
      activeBundleCollectionsCount,
      totalBundlesCount,
      activeBundlesCount,
      totalBreakCollectionsCount,
      activeBreakCollectionsCount,
      totalBreaksCount,
      activeBreaksCount
    ] = await Promise.all([
      // Total Bundle Collections
      prisma.bundleCollection.count({
        where: { shop }
      }),
      // Active Bundle Collections: count collections that have ≥1 bundle with status Active (case-insensitive)
      prisma.bundleCollection.count({
        where: {
          shop,
          bundles: {
            some: {
              OR: [{ status: 'Active' }, { status: 'active' }]
            }
          }
        }
      }),
      // Total Bundles (only bundles that have a created Shopify product)
      prisma.bundle.count({
        where: { shop, NOT: { shopifyBundleProductId: null } }
      }),
      // Active Bundles (only bundles with a created Shopify product; status Active/active)
      prisma.bundle.count({
        where: {
          shop,
          NOT: { shopifyBundleProductId: null },
          OR: [{ status: 'Active' }, { status: 'active' }]
        }
      }),
      // Total Break Collections
      prisma.breakCollection.count({
        where: { shop }
      }),
      // Active Break Collections: count collections that have ≥1 break with status Active (case-insensitive)
      prisma.breakCollection.count({
        where: {
          shop,
          breaks: {
            some: {
              OR: [{ status: 'Active' }, { status: 'active' }]
            }
          }
        }
      }),
      // Total Breaks
      prisma.break.count({
        where: { shop }
      }),
      // Active Breaks (form may save 'active' lowercase)
      prisma.break.count({
        where: {
          shop,
          OR: [{ status: 'Active' }, { status: 'active' }]
        }
      })
    ]);

    // Calculate live counts from Prisma
    const liveCounts = {
      totalBundleCollections: totalBundleCollectionsCount,
      activeBundleCollections: activeBundleCollectionsCount,
      totalBundles: totalBundlesCount,
      activeBundles: activeBundlesCount,
      totalBreakCollections: totalBreakCollectionsCount,
      activeBreakCollections: activeBreakCollectionsCount,
      totalBreaks: totalBreaksCount,
      activeBreaks: activeBreaksCount,
      lastUpdated: new Date().toISOString(),
    };

    return json({
      bundleAnalytics,
      breakAnalytics,
      bundleTrendData,
      breakTrendData,
      bundleMonthlyData,
      breakMonthlyData,
      monthlyRevenueData,
      liveCounts,
      shopCurrency,
    });
  } catch (error) {
    console.error('Error loading analytics:', error);
    return json({
      bundleAnalytics: [],
      breakAnalytics: [],
      bundleTrendData: [],
      breakTrendData: [],
      bundleMonthlyData: [],
      breakMonthlyData: [],
      monthlyRevenueData: [],
      liveCounts: {
        totalBundleCollections: 0,
        activeBundleCollections: 0,
        totalBundles: 0,
        activeBundles: 0,
        totalBreakCollections: 0,
        activeBreakCollections: 0,
        totalBreaks: 0,
        activeBreaks: 0,
        lastUpdated: new Date().toISOString(),
      },
      shopCurrency: 'USD',
    });
  }
}

// Calculate trend data grouped by month (non-cumulative for line graph)
function calculateTrendData(collections, type) {
  const trendMap = new Map();
  
  collections.forEach(collection => {
    const items = type === 'bundles' ? collection.bundles : collection.breaks;
    
    items.forEach(item => {
      const date = new Date(item.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const monthIndex = date.getMonth();
      const year = date.getFullYear();
      
      if (!trendMap.has(monthKey)) {
        trendMap.set(monthKey, {
          name: date.toLocaleDateString('en-US', { month: 'short' }),
          fullName: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          month: monthIndex,
          year: year,
          monthKey: monthKey,
          active: 0,
          inactive: 0,
          total: 0,
        });
      }
      
      const monthData = trendMap.get(monthKey);
      if ((String(item.status || '').toLowerCase()) === 'active') {
        monthData.active++;
      } else {
        monthData.inactive++;
      }
      monthData.total++;
    });
  });
  
  // Convert to array and sort by monthKey
  const trend = Array.from(trendMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  
  // Fill in missing months for last 12 months
  const now = new Date();
  const last12Months = [];
  for (let i = 11; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const existing = trend.find(t => t.monthKey === monthKey);
    if (existing) {
      last12Months.push(existing);
    } else {
      last12Months.push({
        name: date.toLocaleDateString('en-US', { month: 'short' }),
        fullName: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        month: date.getMonth(),
        year: date.getFullYear(),
        monthKey: monthKey,
        active: 0,
        inactive: 0,
        total: 0,
      });
    }
  }
  
  return last12Months;
}

// Calculate monthly growth data for line graph
function calculateMonthlyGrowthData(collections, type) {
  const trendData = calculateTrendData(collections, type);
  
  // Calculate growth rate (percentage change from previous month)
  return trendData.map((month, index) => {
    const prevMonth = index > 0 ? trendData[index - 1] : null;
    let growthRate = 0;
    
    if (prevMonth && prevMonth.total > 0) {
      growthRate = ((month.total - prevMonth.total) / prevMonth.total) * 100;
    } else if (prevMonth === null && month.total > 0) {
      growthRate = 100; // First month with data
    }
    
    return {
      ...month,
      growthRate: growthRate.toFixed(1),
    };
  });
}

// Stat Card Component
function StatCard({ title, value, trend, trendValue, subtitle }) {
  return (
    <div style={{
      background: 'white',
      borderRadius: '8px',
      padding: '24px',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
      border: '1px solid #e5e7eb'
    }}>
      <div style={{ marginBottom: '8px' }}>
        <span style={{ 
          fontSize: '14px', 
          color: '#6b7280',
          fontWeight: '500'
        }}>
          {title}
        </span>
      </div>
      <div style={{ 
        marginBottom: '8px'
      }}>
        <span style={{ 
          fontSize: '32px', 
          fontWeight: '700',
          color: '#111827'
        }}>
          {value.toLocaleString()}
        </span>
      </div>
      <div style={{ fontSize: '13px', color: '#6b7280' }}>
        {subtitle}
      </div>
    </div>
  );
}

// Revenue Line Chart Component using Recharts - X-axis: Months, Y-axis: Revenue
function RevenueLineChart({ revenueData, title, currency = 'USD' }) {
  if (!revenueData || !revenueData.simpleChartData || revenueData.simpleChartData.length === 0) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
        <p style={{ margin: 0, fontSize: '14px' }}>No revenue data available</p>
      </div>
    );
  }

  const data = revenueData.simpleChartData;
  
  // Calculate totals for summary cards
  const bundleTotal = data.reduce((sum, item) => sum + item.bundle, 0);
  const breakTotal = data.reduce((sum, item) => sum + item.break, 0);

  // Y-axis: compact INR (avoid every tick showing ₹0k when values are small)
  const formatCurrency = (value) => {
    const v = Number(value);
    if (!Number.isFinite(v)) return currency === 'INR' || currency === '₹' ? '₹0' : '0';
    if (currency === 'INR' || currency === '₹') {
      const a = Math.abs(v);
      if (a >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`;
      if (a >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
      if (a >= 1e3) return `₹${(v / 1e3).toFixed(0)}k`;
      return `₹${Math.round(v)}`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatTooltipCurrency = (value) => {
    if (currency === 'INR' || currency === '₹') {
      return `₹${value.toLocaleString()}`;
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div style={{ width: '100%' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ 
          fontSize: '24px', 
          fontWeight: '700', 
          color: '#111827', 
          marginBottom: '8px' 
        }}>
          {title || 'Monthly Revenue Analysis'}
        </h1>
        <p style={{ fontSize: '14px', color: '#6b7280' }}>
          Comparing Bundle vs Break collections performance
        </p>
      </div>

      <div style={{
        background: 'white',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        border: '1px solid #e5e7eb'
      }}>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart 
            data={data} 
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
            <XAxis 
              dataKey="month" 
              stroke="#64748b"
              style={{ fontSize: '14px', fontWeight: '500' }}
            />
            <YAxis 
              tickFormatter={formatCurrency}
              stroke="#64748b"
              style={{ fontSize: '14px', fontWeight: '500' }}
            />
            <Tooltip 
              formatter={(value) => formatTooltipCurrency(value)}
              contentStyle={{ 
                backgroundColor: 'white', 
                border: '1px solid #e0e0e0',
                borderRadius: '8px',
                boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
              }}
            />
            <Legend 
              wrapperStyle={{ paddingTop: '20px' }}
              iconType="line"
            />
            <Line 
              type="monotone" 
              dataKey="bundle" 
              stroke="#3b82f6" 
              strokeWidth={3}
              dot={{ fill: '#3b82f6', r: 5 }}
              activeDot={{ r: 7 }}
              name="Bundle Collection"
            />
            <Line 
              type="monotone" 
              dataKey="break" 
              stroke="#10b981" 
              strokeWidth={3}
              dot={{ fill: '#10b981', r: 5 }}
              activeDot={{ r: 7 }}
              name="Break Collection"
            />
          </LineChart>
        </ResponsiveContainer>

        {/* Summary Cards */}
        <div style={{
          marginTop: '32px',
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '24px'
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)',
            borderRadius: '8px',
            padding: '24px',
            borderLeft: '4px solid #3b82f6'
          }}>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#1e3a8a',
              marginBottom: '8px'
            }}>
              Bundle Collection
            </h3>
            <p style={{
              fontSize: '28px',
              fontWeight: '700',
              color: '#2563eb',
              margin: 0
            }}>
              {formatTooltipCurrency(bundleTotal)}
            </p>
            <p style={{
              fontSize: '13px',
              color: '#1e40af',
              marginTop: '4px',
              margin: 0
            }}>
              Total Annual Revenue
            </p>
          </div>

          <div style={{
            background: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)',
            borderRadius: '8px',
            padding: '24px',
            borderLeft: '4px solid #10b981'
          }}>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#065f46',
              marginBottom: '8px'
            }}>
              Break Collection
            </h3>
            <p style={{
              fontSize: '28px',
              fontWeight: '700',
              color: '#059669',
              margin: 0
            }}>
              {formatTooltipCurrency(breakTotal)}
            </p>
            <p style={{
              fontSize: '13px',
              color: '#047857',
              marginTop: '4px',
              margin: 0
            }}>
              Total Annual Revenue
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Custom Line Chart Component for Monthly Trends (original - kept for other uses)
function CustomLineChart({ data, title, lines = [], currency = 'USD', isCurrency = false }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
        <p style={{ margin: 0, fontSize: '14px' }}>No data available</p>
      </div>
    );
  }

  const chartHeight = 300;
  const chartWidth = Math.max(800, data.length * 80); // Responsive width based on data points
  const padding = { top: 40, right: 40, bottom: 60, left: 70 }; // Increased left padding for currency
  const graphWidth = chartWidth - padding.left - padding.right;
  const graphHeight = chartHeight - padding.top - padding.bottom;

  // Find max value for scaling
  const allValues = [];
  lines.forEach(line => {
    data.forEach(point => {
      if (point[line.dataKey] !== undefined) {
        allValues.push(point[line.dataKey]);
      }
    });
  });
  const maxValue = Math.max(...allValues, 1);
  const minValue = Math.min(...allValues, 0);
  const valueRange = maxValue - minValue || 1;

  // Calculate Y-axis scale
  const yAxisSteps = 6;
  const yStep = Math.ceil(maxValue / yAxisSteps);
  const yAxisMax = yStep * yAxisSteps;
  const yAxisLabels = [];
  for (let i = 0; i <= yAxisSteps; i++) {
    yAxisLabels.push(i * yStep);
  }

  // Format value for display
  const formatValue = (value) => {
    if (isCurrency) {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(value);
    }
    return value.toLocaleString();
  };

  // Generate SVG path for each line
  const generatePath = (lineDataKey) => {
    const points = data.map((point, index) => {
      const divisor = data.length > 1 ? data.length - 1 : 1;
      const x = padding.left + (index / divisor) * graphWidth;
      const normalizedValue = valueRange > 0 ? ((point[lineDataKey] || 0) - minValue) / valueRange : 0;
      const y = padding.top + graphHeight - normalizedValue * graphHeight;
      return { x, y, value: point[lineDataKey] || 0 };
    });

    let path = '';
    if (points.length === 1) {
      // Single point - draw a horizontal line
      path = `M ${points[0].x} ${points[0].y} L ${points[0].x + 50} ${points[0].y}`;
    } else {
      points.forEach((point, index) => {
        if (index === 0) {
          path += `M ${point.x} ${point.y}`;
        } else {
          // Use smooth curve (quadratic bezier)
          const prevPoint = points[index - 1];
          const controlX = (prevPoint.x + point.x) / 2;
          path += ` Q ${prevPoint.x} ${prevPoint.y}, ${controlX} ${(prevPoint.y + point.y) / 2}`;
          path += ` T ${point.x} ${point.y}`;
        }
      });
    }

    return { path, points };
  };

  return (
    <div id={`chart-container-${title}`} style={{ width: '100%', padding: '20px' }}>
      <h3 style={{ 
        fontSize: '18px', 
        fontWeight: '600',
        color: '#111827',
        margin: '0 0 24px 0',
        textAlign: 'center'
      }}>
        {title}
      </h3>
      <div style={{ 
        width: '100%', 
        overflowX: 'auto',
        background: '#f9fafb',
        borderRadius: '8px',
        padding: '20px',
        border: '1px solid #e5e7eb'
      }}>
        <svg 
          width={chartWidth} 
          height={chartHeight}
          style={{ display: 'block' }}
        >
          {/* Grid lines */}
          {yAxisLabels.map((label, index) => {
            const y = padding.top + graphHeight - (label / yAxisMax) * graphHeight;
            return (
              <g key={index}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={padding.left + graphWidth}
                  y2={y}
                  stroke="#e5e7eb"
                  strokeWidth="1"
                  strokeDasharray="4,4"
                />
                <text
                  x={padding.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill="#6b7280"
                >
                  {isCurrency ? formatValue(label) : label}
                </text>
              </g>
            );
          })}

          {/* X-axis labels */}
          {data.map((point, index) => {
            const divisor = data.length > 1 ? data.length - 1 : 1;
            const x = padding.left + (index / divisor) * graphWidth;
            return (
              <text
                key={index}
                x={x}
                y={chartHeight - padding.bottom + 20}
                textAnchor="middle"
                fontSize="11"
                fill="#6b7280"
                fontWeight="500"
              >
                {point.name}
              </text>
            );
          })}

          {/* Draw lines */}
          {lines.map((line, lineIndex) => {
            const { path, points } = generatePath(line.dataKey);
            return (
              <g key={lineIndex}>
                {/* Line */}
                <path
                  d={path}
                  fill="none"
                  stroke={line.color || '#3b82f6'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Data points */}
                {points.map((point, pointIndex) => (
                  <g key={pointIndex}>
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r="5"
                      fill={line.color || '#3b82f6'}
                      stroke="white"
                      strokeWidth="2"
                    />
                    {/* Tooltip on hover */}
                    <title>{`${isCurrency ? formatValue(point.value) : point.value} ${line.label || ''}`}</title>
                  </g>
                ))}
              </g>
            );
          })}

          {/* Y-axis line */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={padding.top + graphHeight}
            stroke="#374151"
            strokeWidth="2"
          />

          {/* X-axis line */}
          <line
            x1={padding.left}
            y1={padding.top + graphHeight}
            x2={padding.left + graphWidth}
            y2={padding.top + graphHeight}
            stroke="#374151"
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* Legend */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        gap: '24px', 
        marginTop: '20px',
        flexWrap: 'wrap'
      }}>
        {lines.map((line, index) => (
          <div key={index} style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px' 
          }}>
            <div style={{
              width: '16px',
              height: '3px',
              background: line.color || '#3b82f6',
              borderRadius: '2px'
            }}></div>
            <span style={{ 
              fontSize: '13px', 
              color: '#374151',
              fontWeight: '500'
            }}>
              {line.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Column Chart Component
function ColumnChart({ active, inactive, total, title, colors = { active: '#10b981', inactive: '#ef4444' } }) {
  if (total === 0) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
        <p style={{ margin: 0, fontSize: '14px' }}>No data available</p>
      </div>
    );
  }

  const activeColor = colors.active || '#10b981';
  const inactiveColor = colors.inactive || '#ef4444';
  const activePercentage = (active / total) * 100;
  const inactivePercentage = (inactive / total) * 100;
  const maxValue = Math.max(active, inactive);
  const chartHeight = 100;

  return (
    <div style={{ 
      width: '100%', 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      padding: '16px 10px'
    }}>
      <div style={{ 
        display: 'flex', 
        alignItems: 'flex-end', 
        justifyContent: 'center',
        gap: '24px',
        // height: chartHeight + 'px',
        width: '100%',
        maxWidth: '280px',
        marginBottom: '20px'
      }}>
        {/* Active Column */}
        <div style={{ 
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
          flex: 1,
          maxWidth: '100px'
        }}>
          <div style={{
            width: '100%',
            minHeight: '45px',
            height: Math.max((active / maxValue) * chartHeight, 45) + 'px',
            background: 'linear-gradient(180deg, ' + activeColor + ' 0%, ' + activeColor + 'dd 100%)',
            borderRadius: '6px 6px 0 0',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            transition: 'all 0.3s ease'
          }}>
            <span style={{
              fontSize: '18px',
              fontWeight: '700',
              color: 'white',
              textShadow: '0 1px 2px rgba(0,0,0,0.3)'
            }}>
              {active}
            </span>
          </div>
          <div style={{
            textAlign: 'center',
            width: '100%'
          }}>
            <div style={{ 
              fontSize: '13px', 
              color: '#374151',
              fontWeight: '600',
              marginBottom: '4px'
            }}>
              Active
            </div>
            <div style={{ 
              fontSize: '12px', 
              color: '#6b7280',
              fontWeight: '500'
            }}>
              {activePercentage.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Inactive Column */}
        <div style={{ 
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
          flex: 1,
          maxWidth: '100px'
        }}>
          <div style={{
            width: '100%',
            minHeight: '45px',
            height: Math.max((inactive / maxValue) * chartHeight, 45) + 'px',
            background: 'linear-gradient(180deg, ' + inactiveColor + ' 0%, ' + inactiveColor + 'dd 100%)',
            borderRadius: '6px 6px 0 0',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            transition: 'all 0.3s ease'
          }}>
            <span style={{
              fontSize: '18px',
              fontWeight: '700',
              color: 'white',
              textShadow: '0 1px 2px rgba(0,0,0,0.3)'
            }}>
              {inactive}
            </span>
          </div>
          <div style={{
            textAlign: 'center',
            width: '100%'
          }}>
            <div style={{ 
              fontSize: '13px', 
              color: '#374151',
              fontWeight: '600',
              marginBottom: '4px'
            }}>
              Inactive
            </div>
            <div style={{ 
              fontSize: '12px', 
              color: '#6b7280',
              fontWeight: '500'
            }}>
              {inactivePercentage.toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      {/* Total Display */}
      <div style={{
        padding: '10px 20px',
        background: '#f3f4f6',
        borderRadius: '6px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        marginBottom: '12px'
      }}>
        <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>
          Total:
        </span>
        <span style={{ fontSize: '20px', fontWeight: '700', color: '#111827' }}>
          {total}
        </span>
      </div>

      {/* Title */}
      {title && (
        <h3 style={{ 
          fontSize: '15px', 
          fontWeight: '600',
          color: '#111827',
          margin: 0,
          textAlign: 'center'
        }}>
          {title}
        </h3>
      )}
    </div>
  );
}

// Main Component
export default function Analytics() {
  const loaderData = useLoaderData();
  const fetcher = useFetcher();
  
  // Use live data from loader or fetcher
  const [liveData, setLiveData] = useState(loaderData.liveCounts || {
    totalBundleCollections: 0,
    activeBundleCollections: 0,
    totalBundles: 0,
    activeBundles: 0,
    totalBreakCollections: 0,
    activeBreakCollections: 0,
    totalBreaks: 0,
    activeBreaks: 0,
    lastUpdated: null,
  });

  // Auto-refresh data every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetcher.load('/app/analytics');
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Update live data when fetcher returns new data
  useEffect(() => {
    if (fetcher.data?.liveCounts) {
      setLiveData(fetcher.data.liveCounts);
    }
  }, [fetcher.data]);

  // Use live data or fallback to loader data
  const data = fetcher.data || loaderData;
  const counts = liveData;
  const shopCurrency = data.shopCurrency || 'USD';
  
  // Get monthly data for line graphs
  const bundleMonthlyData = data.bundleMonthlyData || [];
  const breakMonthlyData = data.breakMonthlyData || [];
  const monthlyRevenueData = data.monthlyRevenueData || [];

  // Calculate statistics from live data
  const totalBundleCollections = counts.totalBundleCollections;
  const activeBundleCollections = counts.activeBundleCollections;
  const totalBundles = counts.totalBundles;
  const activeBundles = counts.activeBundles;
  
  const totalBreakCollections = counts.totalBreakCollections;
  const activeBreakCollections = counts.activeBreakCollections;
  const totalBreaks = counts.totalBreaks;
  const activeBreaks = counts.activeBreaks;

  return (
    <div style={{ 
      minHeight: '100vh',
      background: '#f9fafb',
      padding: '24px'
    }}>
      {/* Header */}
      <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ 
            fontSize: '28px', 
            fontWeight: '700',
            color: '#111827',
            margin: '0 0 8px 0'
          }}>
            Analytics
          </h1>
          <p style={{ 
            fontSize: '14px', 
            color: '#6b7280',
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#10b981',
              display: 'inline-block',
              animation: 'pulse 2s infinite'
            }}></span>
            Live Data
          </p>
        </div>
        <button
          onClick={() => fetcher.load('/app/analytics')}
          style={{
            padding: '8px 16px',
            background: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 1V15M1 8H15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          {fetcher.state === 'loading' ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>

      {/* Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '20px',
        marginBottom: '24px'
      }}>
        <StatCard
          title="Total Bundle Collections"
          value={totalBundleCollections}
          trend={58.3}
          trendValue={35000}
          
        />
        <StatCard
          title="Total Bundles"
          value={totalBundles}
          trend={70.5}
          trendValue={8900}
         
        />
        <StatCard
          title="Total Break Collections"
          value={totalBreakCollections}
          trend={-27.4}
          trendValue={2026}
          
        />
        <StatCard
          title="Total Breaks"
          value={totalBreaks}
          trend={27.4}
          trendValue={20395}
          
        />
      </div>

      {/* Column Charts Grid - Fixed Size */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
        gap: '20px',
        width: '100%'
      }}>
        {/* Total Bundle Collections */}
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '70px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minHeight: '400px',
          maxHeight: '400px'
        }}>
          <ColumnChart
            active={activeBundleCollections}
            inactive={totalBundleCollections - activeBundleCollections}
            total={totalBundleCollections}
            title="Bundle Collections"
            colors={{ active: '#10b981', inactive: '#ef4444' }}
          />
        </div>

        {/* Total Bundles */}
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '70px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minHeight: '400px',
          maxHeight: '400px'
        }}>
          <ColumnChart
            active={activeBundles}
            inactive={totalBundles - activeBundles}
            total={totalBundles}
            title="Bundles"
            colors={{ active: '#3b82f6', inactive: '#f59e0b' }}
          />
        </div>

        {/* Total Break Collections */}
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '70px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minHeight: '400px',
          maxHeight: '400px'
        }}>
          <ColumnChart
            active={activeBreakCollections}
            inactive={totalBreakCollections - activeBreakCollections}
            total={totalBreakCollections}
            title="Break Collections"
            colors={{ active: '#8b5cf6', inactive: '#ec4899' }}
          />
        </div>

        {/* Total Breaks */}
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '70px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minHeight: '400px',
          maxHeight: '400px'
        }}>
          <ColumnChart
            active={activeBreaks}
            inactive={totalBreaks - activeBreaks}
            total={totalBreaks}
            title="Breaks"
            colors={{ active: '#14b8a6', inactive: '#f97316' }}
          />
        </div>
      </div>

      {/* Line Graphs Section - Monthly Revenue */}
      <div style={{
        marginTop: '32px',
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: '24px'
      }}>
        {/* Monthly Revenue Trend - Months on Y-axis, Years on X-axis */}
        <div style={{
          background: 'white',
          borderRadius: '8px',
          padding: '24px',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          border: '1px solid #e5e7eb'
        }}>
          <RevenueLineChart
            key={`revenue-chart-${counts.lastUpdated}`}
            title="Monthly Revenue Analysis"
            revenueData={monthlyRevenueData}
            currency={shopCurrency}
          />
        </div>
      </div>
    </div>
  );
}