export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transportation',
  'Utilities & Bills',
  'Shopping',
  'Entertainment',
  'Health & Fitness',
  'Travel',
  'Education',
  'Personal',
  'Other',
];

export const PAYMENT_METHODS = [
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Other',
];

const CATEGORY_KEYWORDS = {
  'Food & Dining': [
    'food', 'lunch', 'dinner', 'breakfast', 'snacks', 'snack', 'coffee', 'tea',
    'cafe', 'starbucks', 'swiggy', 'zomato', 'mcdonalds', 'kfc', 'dominos',
    'pizza', 'burger', 'restaurant', 'meal', 'dessert', 'ice cream', 'biryani',
    'chai', 'hotel food', 'shawarma', 'juice', 'bakery'
  ],
  'Groceries': [
    'groceries', 'grocery', 'supermarket', 'vegetables', 'fruits', 'veggies',
    'milk', 'bread', 'eggs', 'blinkit', 'zepto', 'instamart', 'dmart',
    'bigbasket', 'ration', 'provisions', 'meat', 'chicken', 'fish', 'rice'
  ],
  'Entertainment': [
    'movie', 'cinema', 'theatre', 'theater', 'netflix', 'spotify', 'game',
    'gaming', 'prime', 'hotstar', 'youtube', 'concert', 'party', 'club',
    'outing', 'show', 'amusement', 'steam', 'playstation', 'pvr', 'imax',
    'movie ticket', 'cinema ticket'
  ],
  'Transportation': [
    'cab', 'taxi', 'uber', 'ola', 'auto', 'metro', 'bus', 'petrol', 'diesel',
    'fuel', 'toll', 'parking', 'rapido', 'train', 'flight', 'railway',
    'flight ticket', 'train ticket', 'bus ticket', 'metro ticket', 'plane ticket',
    'fare', 'transport', 'car wash', 'service'
  ],
  'Utilities & Bills': [
    'electricity', 'current', 'water bill', 'water', 'gas', 'cylinder',
    'wifi', 'internet', 'recharge', 'broadband', 'rent', 'maintenance',
    'mobile recharge', 'bill', 'bills', 'electricity bill', 'power'
  ],
  'Shopping': [
    'clothes', 'shoes', 'sneakers', 'sneaker', 'footwear', 'nike', 'adidas', 'puma',
    'amazon', 'flipkart', 'myntra', 'electronics', 'hoodie', 'jacket',
    'dress', 'shirt', 'pants', 'jeans', 'tshirt', 'shopping', 'gadget',
    'laptop', 'phone', 'charger', 'apparel', 'watch', 'bag'
  ],
  'Health & Fitness': [
    'medicine', 'medicines', 'doctor', 'pharmacy', 'hospital', 'gym',
    'protein', 'supplements', 'clinic', 'medical', 'dental', 'dentist',
    'therapy', 'fitness', 'yoga', 'tablet', 'tablets'
  ],
  'Travel': [
    'trip', 'vacation', 'hotel', 'resort', 'airbnb', 'homestay',
    'stay', 'tourism', 'sightseeing', 'tour'
  ],
  'Education': [
    'course', 'udemy', 'coursera', 'books', 'book', 'tuition', 'exam',
    'exam fee', 'college', 'school', 'fee', 'fees', 'stationery', 'notebook'
  ],
  'Personal': [
    'haircut', 'salon', 'spa', 'grooming', 'cosmetics', 'perfume',
    'skincare', 'barber', 'makeup'
  ],
};

/**
 * Infer category from expense description text
 * @param {string} description 
 * @returns {string} One of EXPENSE_CATEGORIES
 */
export function inferExpenseCategory(description = '') {
  const clean = description.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const kw of keywords) {
      const regex = new RegExp(`\\b${kw.replace(/[-\s]/g, '[-\\s]')}\\b`, 'i');
      if (regex.test(clean)) {
        return category;
      }
    }
  }
  return 'Other';
}
