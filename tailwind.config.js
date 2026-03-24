/** @type {import('tailwindcss').Config} */
export default {
    content: ['./*.html'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Heebo', 'sans-serif'],
            },
            colors: {
                brand: {
                    bg: '#F5F7F7',
                    lavender: '#D0CBF2',
                    pink: '#F7DAF3',
                    text: '#2D3748',
                    heading: '#1A202C',
                    phone: '#1F75ED',
                    wa: '#25D366',
                    'wa-hover': '#20BA56',
                    'wa-teal': '#128C7E',
                },
            },
        },
    },
    plugins: [],
};
