export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        page: 'var(--page)',
        surface: 'var(--surface)',
        line: 'var(--border)',
        accent: 'var(--primary)',
        'accent-hover': 'var(--primary-hover)',
        tint: 'var(--tint)',
        buyer: 'var(--buyer)',
        'buyer-tint': 'var(--buyer-tint)',
        'buyer-ink': 'var(--buyer-ink)',
        seller: 'var(--seller)',
        'seller-tint': 'var(--seller-tint)',
        'seller-ink': 'var(--seller-ink)',
      },
      borderRadius: {theme: 'var(--radius)'},
      boxShadow: {card: 'var(--card-shadow)'},
    },
  },
  plugins: [],
}
