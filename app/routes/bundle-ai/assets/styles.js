export const COLLECTION_STYLES = `
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          background-color: #f5f5f5;
          color: #333;
          line-height: 1.6;
        }
        
        .collections-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        
        .page-title {
          font-size: 2rem;
          font-weight: 600;
          color: #24292e;
          margin-bottom: 30px;
          text-align: center;
        }
        
        .collection-item {
          border-radius: 8px;
          padding: 20px;
          margin-bottom: 30px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        
        .collection-header {
          margin-bottom: 20px;
        }
        
        .collection-header h2 {
          font-size: 1.5rem;
          font-weight: 600;
          margin-bottom: 10px;
        }
        
        .subtitle {
          font-size: 1rem;
          margin-bottom: 10px;
          opacity: 0.8;
        }
        
        .collection-meta {
          display: flex;
          gap: 15px;
          align-items: center;
          flex-wrap: wrap;
        }
        
        .status-badge {
          padding: 4px 12px;
          border-radius: 4px;
          font-size: 0.875rem;
          font-weight: 500;
        }
        
        .bundle-header .status-badge {
          position: absolute;
          top: -10px;
          right: -10px;
          padding: 4px 8px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 700;
          box-shadow: 0 1px 2px rgba(0,0,0,0.08);
          opacity: 0.95;
        }
        
        .created-date, .bundle-type {
          font-size: 0.875rem;
          color: #666;
        }
        
        .breaks-section, .bundles-section {
          margin-top: 20px;
        }
        
        .breaks-section h3, .bundles-section h3 {
          font-size: 1.25rem;
          font-weight: 600;
          color: #0366d6;
          margin-bottom: 15px;
        }
        
        .break-item, .bundle-item {
          width: 355px;
          border-radius: 6px;
          padding: 15px;
          margin: 15px 0;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        
        .break-header, .bundle-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 15px;
          flex-wrap: wrap;
          gap: 10px;
        }
        
        .break-header h4, .bundle-header h4 {
          font-size: 1.125rem;
          font-weight: 600;
          margin: 0;
        }
        
        .bundle-meta {
          display: flex;
          gap: 10px;
          align-items: center;
        }
        
        .free-shipping-banner, .free-gift-banner {
          padding: 8px 12px;
          border-radius: 4px;
          font-size: 0.875rem;
          font-weight: 500;
          margin-bottom: 15px;
          text-align: center;
        }
        
        .products-section h5 {
          font-size: 1rem;
          font-weight: 600;
          color: #0366d6;
          margin-bottom: 15px;
        }
        
        .product-item {
          border-radius: 4px;
          padding: 12px;
          margin: 10px 0;
          position: relative;
        }
        
        .plus-icon {
          display: flex;
          justify-content: center;
          align-items: center;
          width: 48px;
          height: 48px;
          margin: 0 auto 10px;
          background: #f6f8fa;
          border-radius: 50%;
          border: 1px solid #d1d5da;
          box-shadow: 0 1px 2px rgba(0,0,0,0.06);
        }
        
        .quantity-offer {
          border-radius: 4px;
          padding: 12px;
          margin-bottom: 10px;
        }
        
        .offer-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }
        
        .discount-badge {
          padding: 2px 8px;
          border-radius: 3px;
          font-size: 0.75rem;
          font-weight: 600;
        }
        
        .product-details {
          display: flex;
          gap: 12px;
          align-items: flex-start;
        }
        
        .product-thumbnail {
          width: 60px;
          height: 60px;
          object-fit: cover;
          border-radius: 4px;
          border: 1px solid #e1e5e9;
        }
        
        .product-info {
          flex: 1;
        }
        
        .product-info h6 {
          font-size: 0.875rem;
          font-weight: 500;
          margin-bottom: 5px;
          line-height: 1.4;
        }
        
        .price-section {
          display: flex;
          gap: 8px;
          align-items: center;
        }
        
        .price, .original-price {
          font-size: 0.875rem;
          font-weight: 600;
        }
        
        .discounted-price {
          font-size: 0.875rem;
          font-weight: 600;
        }
        
        .original-price {
          text-decoration: line-through;
          opacity: 0.7;
        }
        
        .no-data {
          text-align: center;
          padding: 60px 20px;
          color: #586069;
        }
        
        .no-data h2 {
          font-size: 1.5rem;
          margin-bottom: 15px;
        }
        
        @media (max-width: 768px) {
          .collections-container {
            padding: 15px;
          }
          
          .page-title {
            font-size: 1.5rem;
          }
          
          .collection-meta {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
          }
          
          .break-header, .bundle-header {
            flex-direction: column;
            align-items: flex-start;
          }
          
          .product-details {
            flex-direction: column;
            gap: 8px;
          }
          
          .product-thumbnail {
            width: 80px;
            height: 80px;
          }
        }
`; 