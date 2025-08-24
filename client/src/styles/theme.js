// MCS Holdings Portal Design System
// Brand colors and typography specifications

export const theme = {
  // Color Palette
  colors: {
    primary: '#003B75',      // Primary dark blue
    secondary: '#2A7DE1',    // Primary blue  
    darkGray: '#5A595C',     // Dark gray
    lightGray: '#BEC0CC',    // Light gray
    accent: '#F7941D',       // Orange accent
    white: '#FFFFFF',
    black: '#000000',
    
    // Semantic colors derived from palette
    background: '#FFFFFF',
    surface: '#F8F9FA',
    border: '#BEC0CC',
    text: {
      primary: '#5A595C',
      secondary: '#BEC0CC',
      onPrimary: '#FFFFFF',
      onAccent: '#FFFFFF'
    },
    
    // Status colors
    success: '#28a745',
    warning: '#F7941D',
    error: '#dc3545',
    info: '#2A7DE1'
  },
  
  // Typography
  fonts: {
    primary: "'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif",
    weights: {
      light: 300,
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700
    }
  },
  
  // Spacing scale
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px'
  },
  
  // Breakpoints for responsive design
  breakpoints: {
    mobile: '480px',
    tablet: '768px',
    desktop: '1024px',
    wide: '1200px'
  },
  
  // Border radius
  borderRadius: {
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    round: '50%'
  },
  
  // Shadows
  shadows: {
    sm: '0 1px 3px rgba(0, 59, 117, 0.12), 0 1px 2px rgba(0, 59, 117, 0.24)',
    md: '0 3px 6px rgba(0, 59, 117, 0.16), 0 3px 6px rgba(0, 59, 117, 0.23)',
    lg: '0 10px 20px rgba(0, 59, 117, 0.19), 0 6px 6px rgba(0, 59, 117, 0.23)',
    xl: '0 14px 28px rgba(0, 59, 117, 0.25), 0 10px 10px rgba(0, 59, 117, 0.22)'
  }
};

export default theme;
