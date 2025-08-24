# MCS Holdings Portal - Design System

## Brand Colors

### Primary Colors
- **Primary (#003B75)** - Main brand color, use for headers, primary buttons, navigation
- **Secondary (#2A7DE1)** - Secondary actions, links, highlights
- **Accent (#F7941D)** - Call-to-action buttons, important highlights, notifications

### Neutral Colors  
- **Dark Gray (#5A595C)** - Primary text color, body text
- **Light Gray (#BEC0CC)** - Secondary text, borders, subtle backgrounds

## Typography

### Font Family
- **Primary Font**: Montserrat (Google Fonts)
- **Fallback**: System font stack for compatibility

### Font Weights
- **Light (300)**: Large headings, subtle text
- **Regular (400)**: Body text, default
- **Medium (500)**: Subheadings, important text
- **Semibold (600)**: Card titles, section headers  
- **Bold (700)**: Main headings, emphasis

## Usage Guidelines

### Color Applications

**Primary Blue (#003B75)**
- Main navigation bar
- Primary buttons (Login, Submit, Save)
- Section headers
- Company logo elements

**Secondary Blue (#2A7DE1)**  
- Secondary buttons (Cancel, View More)
- Links and interactive elements
- Form focus states
- Information alerts

**Orange Accent (#F7941D)**
- Call-to-action buttons (Apply Now, Book Room)
- Notification badges
- Success states
- Important highlights

**Dark Gray (#5A595C)**
- Main body text
- Form labels
- Menu items

**Light Gray (#BEC0CC)**
- Secondary text
- Form borders
- Dividers
- Disabled states

### Accessibility

- All color combinations meet WCAG AA contrast requirements
- Focus states use sufficient contrast ratios
- Color is never the only way to convey information

### Components Using Brand Colors

1. **Navigation**: Primary background, white text
2. **Buttons**: Primary, secondary, accent variants
3. **Cards**: White background with primary title color
4. **Forms**: Secondary color for focus states
5. **Alerts**: Color-coded for different message types

## Implementation

### CSS Custom Properties
All colors are available as CSS custom properties:
```css
--color-primary: #003B75
--color-secondary: #2A7DE1  
--color-accent: #F7941D
--color-dark-gray: #5A595C
--color-light-gray: #BEC0CC
```

### JavaScript Theme Object
Import the theme object for use in styled-components or JavaScript:
```javascript
import { theme } from './styles/theme.js';
```

## File Locations

- **CSS Variables**: `/client/src/index.css`
- **JS Theme Object**: `/client/src/styles/theme.js` 
- **Component Styles**: `/client/src/App.css`
- **Google Fonts Import**: Included in index.css

---

*Last Updated: Created with project initialization*  
*Contact: Development Team for design system updates*
