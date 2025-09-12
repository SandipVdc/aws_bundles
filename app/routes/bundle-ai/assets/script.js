export const COLLECTION_SCRIPT = `
        (function(){
          function getVariantId(button){
            var vid = button.getAttribute('data-variant-id');
            return vid && String(vid).trim() ? vid : null;
          }
          function getSellingPlanId(button){
            var parent = button.closest('.product-item');
            var toggle = parent ? parent.querySelector('.subscription-toggle') : null;
            var checked = toggle ? toggle.checked : false;
            var plan = button.getAttribute('data-selling-plan-id');
            if (checked && plan) return plan;
            if (button.classList && button.classList.contains('subscribe-btn') && plan) return plan;
            return null;
          }
          function getQuantity(button){
            var q = parseInt(button.getAttribute('data-quantity') || '1', 10);
            return isNaN(q) || q < 1 ? 1 : q;
          }
          function addToCart(button){
            var numericVariantId = getVariantId(button);
            if(!numericVariantId){
              console.warn('Missing variant id');
              return;
            }
            var quantity = getQuantity(button);
            var sellingPlanId = getSellingPlanId(button);
            var payload = {
              items: [{
                id: Number(numericVariantId),
                quantity: quantity,
                selling_plan: sellingPlanId || undefined
              }]
            };
            fetch('/cart/add.js', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
              },
              body: JSON.stringify(payload)
            }).then(function(res){ return res.json(); })
              .then(function(){
                button.textContent = 'Added';
                setTimeout(function(){ button.textContent = 'Add to cart'; }, 1200);
              })
              .catch(function(){
                button.textContent = 'Error';
                setTimeout(function(){ button.textContent = 'Add to cart'; }, 1200);
              });
          }
          function bindEvents(root){
            root.addEventListener('click', function(e){
              var target = e.target;
              if(target && target.classList && target.classList.contains('add-to-cart-btn')){
                e.preventDefault();
                addToCart(target);
              }
            }, true);
          }
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function(){ bindEvents(document); });
          } else {
            bindEvents(document);
          }
          var observer = new MutationObserver(function(){
            // Rebind in case container nodes are replaced by theme/AJAX
            bindEvents(document);
          });
          observer.observe(document.documentElement || document.body, { childList: true, subtree: true });
        })();
`; 