module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f9ff',
          100: '#e8f2ff',
          300: '#60a5fa',
          500: '#2563eb',
          700: '#1e40af'
        },
        glass: {
          light: 'rgba(255,255,255,0.9)',
          mid: 'rgba(255,255,255,0.75)'
        }
      },
      borderRadius: {
        'xl-2': '1rem',
        '3xl': '1.5rem'
      },
      boxShadow: {
        'card-lg': '0 30px 60px -20px rgba(15,23,42,0.18), 0 6px 18px -6px rgba(2,6,23,0.08)',
        'card-sm': '0 8px 20px rgba(2,6,23,0.06)'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(18px) scale(.995)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' }
        },
        float: {
          '0%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
          '100%': { transform: 'translateY(0px)' }
        },
        pop: {
          '0%': { opacity: '0', transform: 'scale(.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' }
        },
        shake: {
          '0%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-6px)' },
          '50%': { transform: 'translateX(6px)' },
          '75%': { transform: 'translateX(-4px)' },
          '100%': { transform: 'translateX(0)' }
        },
        pulseSoft: {
          '0%': { boxShadow: '0 0 0 0 rgba(37,99,235,0.12)' },
          '70%': { boxShadow: '0 0 0 12px rgba(37,99,235,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(37,99,235,0)' }
        }
      },
      animation: {
        fadeIn: 'fadeIn 420ms cubic-bezier(.16,.8,.3,1) both',
        slideUp: 'slideUp 520ms cubic-bezier(.16,.8,.3,1) both',
        float: 'float 6s ease-in-out infinite',
        pop: 'pop 320ms cubic-bezier(.2,.9,.25,1) both',
        shake: 'shake 420ms ease-in-out infinite',
        pulseSoft: 'pulseSoft 1400ms ease-out both'
      }
    }
  },
  plugins: []
};