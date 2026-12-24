import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { getApiError } from '../api/client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [cartItems, setCartItems] = useState([]);
  const [cartSummary, setCartSummary] = useState({
    subtotal: 0,
    discountAmount: 0,
    shippingFee: 0,
    taxAmount: 0,
    totalAmount: 0,
    freeShippingThreshold: 999,
  });
  const [itemCount, setItemCount] = useState(0);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [wishlistIds, setWishlistIds] = useState(new Set());

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCartItems([]);
      setItemCount(0);
      setCartSummary({ subtotal: 0, discountAmount: 0, shippingFee: 0, taxAmount: 0, totalAmount: 0, freeShippingThreshold: 999 });
      return;
    }
    try {
      const { data } = await api.get('/cart');
      setCartItems(data.items || []);
      setCartSummary(data.summary);
      setItemCount(data.itemCount || 0);
    } catch {
      // silent
    }
  }, [isAuthenticated]);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setWishlistItems([]);
      setWishlistIds(new Set());
      return;
    }
    try {
      const { data } = await api.get('/wishlist');
      setWishlistItems(data.items || []);
      setWishlistIds(new Set(data.productIds || []));
    } catch {
      // silent
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshCart();
    refreshWishlist();
  }, [refreshCart, refreshWishlist]);

  const addToCart = async (variantId, qty = 1) => {
    if (!isAuthenticated) {
      showToast('Please sign in to add items to your bag.', 'info');
      return false;
    }
    try {
      const { data } = await api.post('/cart', { variantId, qty });
      setCartItems(data.items);
      setCartSummary(data.summary);
      setItemCount(data.itemCount);
      showToast('Added to bag!');
      return true;
    } catch (err) {
      showToast(getApiError(err), 'error');
      return false;
    }
  };

  const updateQty = async (itemId, qty) => {
    try {
      const { data } = await api.patch(`/cart/${itemId}`, { qty });
      setCartItems(data.items);
      setCartSummary(data.summary);
      setItemCount(data.itemCount);
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const removeFromCart = async (itemId) => {
    try {
      const { data } = await api.delete(`/cart/${itemId}`);
      setCartItems(data.items);
      setCartSummary(data.summary);
      setItemCount(data.itemCount);
      showToast('Removed from bag.', 'info');
    } catch (err) {
      showToast(getApiError(err), 'error');
    }
  };

  const toggleWishlist = async (productId) => {
    if (!isAuthenticated) {
      showToast('Please sign in to save items to your wishlist.', 'info');
      return false;
    }
    try {
      const { data } = await api.post(`/wishlist/${productId}`);
      await refreshWishlist();
      showToast(data.message, data.saved ? 'success' : 'info');
      return data.saved;
    } catch (err) {
      showToast(getApiError(err), 'error');
      return false;
    }
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartSummary,
        itemCount,
        wishlistItems,
        wishlistIds,
        refreshCart,
        refreshWishlist,
        addToCart,
        updateQty,
        removeFromCart,
        toggleWishlist,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
