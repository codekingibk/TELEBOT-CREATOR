# TELEBOT CREATOR - Design Guidelines

## Design Approach

**Selected Approach:** Hybrid - Material Design foundation with Matrix/Cyberpunk aesthetic overlay

**Rationale:** This is a utility-focused developer tool requiring excellent usability and clear information hierarchy. The Matrix/cyberpunk theme provides brand personality and visual appeal while Material Design patterns ensure intuitive interactions and accessibility.

**Key Design Principles:**
- Hacker aesthetic meets professional functionality
- Real-time feedback and transparency of system operations
- Clear visual hierarchy for complex multi-step workflows
- Terminal/code-centric design language

---

## Core Design Elements

### A. Color Palette

**Dark Mode (Primary):**
- **Background Base:** 0 0% 0% (pure black)
- **Background Elevated:** 0 0% 4% (near black for cards/panels)
- **Background Terminal:** 120 100% 3% (dark green tint)
- **Primary (Matrix Green):** 123 100% 50% (#00FF41)
- **Primary Dark:** 123 100% 20% (muted matrix green)
- **Success:** 123 100% 50%
- **Warning:** 38 100% 50%
- **Error:** 0 100% 63%
- **Info:** 204 100% 50%

**Accent Colors:**
- Use matrix green (#00FF41) as the primary accent throughout
- Glassmorphic overlays: rgba(0, 255, 65, 0.05) to rgba(0, 255, 65, 0.15)
- Border accents: rgba(0, 255, 65, 0.3)
- Glows and shadows: 0 0 20px rgba(0, 255, 65, 0.3)

### B. Typography

**Font Family:**
- Primary: 'Fira Code', 'Source Code Pro', 'Courier New', monospace
- All text uses monospace fonts to maintain terminal/code aesthetic

**Font Hierarchy:**
- **H1 (Page Titles):** 2.5rem (40px), weight 600, line-height 1.2
- **H2 (Section Headers):** 2rem (32px), weight 600, line-height 1.3
- **H3 (Card Titles):** 1.5rem (24px), weight 500, line-height 1.4
- **Body Text:** 1rem (16px), weight 400, line-height 1.6
- **Small Text:** 0.875rem (14px), weight 400, line-height 1.5
- **Code/Terminal:** 0.9rem (14px), weight 400, line-height 1.5

**Text Treatment:**
- Main headings use gradient text (matrix green to darker green)
- Implementation: `background: linear-gradient(135deg, #00FF41 0%, #00CC00 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent;`
- Secondary text: rgba(0, 255, 65, 0.8)
- Muted text: rgba(0, 255, 65, 0.6)

### C. Layout System

**Spacing Scale (Tailwind units):**
- Use: 2, 4, 6, 8, 12, 16, 20, 24, 32 units
- Component padding: p-6 to p-8 (24-32px)
- Section spacing: py-12 to py-20 (48-80px)
- Grid gaps: gap-6 to gap-8 (24-32px)

**Grid Structure:**
- Sidebar: Fixed 280px width
- Main content: flex-1 with max-width constraints
- Dashboard stats: 4-column grid on desktop, 2-column on tablet, 1-column on mobile
- Card grids: Auto-fit with minmax(280px, 1fr)

**Responsive Breakpoints:**
- Mobile: < 768px (single column, collapsed sidebar)
- Tablet: 768px - 1024px (2-column grids)
- Desktop: > 1024px (full layout with sidebar)

### D. Component Library

**Navigation:**
- **Sidebar:** Fixed left, 280px width, dark background (#0A0A0A), 2px matrix green border-right
- **Nav Items:** 16px vertical padding, 4px left border indicator (transparent → matrix green on hover/active)
- **Active State:** Background rgba(0, 255, 65, 0.15), border-left matrix green, font-weight 600
- **Icons:** 20px width, centered, 12px margin-right from text

**Cards & Panels:**
- **Stat Cards:** Linear gradient background (darker-bg to #111), 2px matrix green border, 12px border-radius, 25px padding
- **Hover Effect:** translateY(-5px) with glow shadow
- **Glassmorphic Cards:** Background rgba(0, 255, 65, 0.05), 1px solid rgba(0, 255, 65, 0.3), backdrop-blur-sm

**Buttons:**
- **Primary:** Background matrix green (#00FF41), color black, 12px padding vertical, 24px horizontal, 6px border-radius
- **Outline:** Transparent background, 2px matrix green border, matrix green text
- **Hover:** All buttons: translateY(-2px), box-shadow glow, slight background opacity change
- **Icon Buttons:** 8px gap between icon and text

**Form Inputs:**
- **Background:** rgba(0, 255, 65, 0.05)
- **Border:** 1px solid rgba(0, 255, 65, 0.3), focus: 2px solid matrix green
- **Text:** Matrix green color
- **Padding:** 12px vertical, 16px horizontal
- **Placeholder:** rgba(0, 255, 65, 0.5)
- **Help Text:** 0.85rem, rgba(0, 255, 65, 0.6)

**Wizard Steps:**
- **Container:** Horizontal flex, centered, 40px bottom margin
- **Step Indicator:** Circle (30px diameter), border 2px, flex with 15px gap
- **Active Step:** Border-color matrix green, background rgba(0, 255, 65, 0.1)
- **Connector Lines:** 2px dashed rgba(0, 255, 65, 0.3) between steps

**Terminal/Console:**
- **Background:** #001100 (dark green tint)
- **Text:** Matrix green (#00FF41)
- **Font:** Fira Code, 14px
- **Padding:** 20px
- **Scrollbar:** Custom styled in matrix green
- **Cursor:** Blinking matrix green underscore

**Activity Feed Items:**
- **Layout:** Horizontal flex, 15px padding, 1px bottom border rgba(0, 255, 65, 0.2)
- **Icon Container:** 40px circle, centered, background rgba(0, 255, 65, 0.1)
- **Timestamp:** 0.85rem, rgba(0, 255, 65, 0.6)

**Status Badges:**
- **Running:** Background rgba(0, 255, 65, 0.2), text matrix green, 6-12px padding, 20px border-radius
- **Stopped:** Background rgba(255, 68, 68, 0.2), text #FF4444
- **Size:** 0.8rem font, 600 weight

**File Tree:**
- **Folder Icons:** Chevron-right/down for expand/collapse
- **Indent:** 20px per level
- **Hover:** Background rgba(0, 255, 65, 0.05)
- **Selected:** Background rgba(0, 255, 65, 0.1), border-left 3px matrix green

### E. Visual Effects

**Matrix Background Animation:**
- Canvas-based binary rain effect (01 characters)
- Falling speed: 35ms interval
- Character size: 14px
- Color: Matrix green (#00FF41) with fade trail (rgba(0, 0, 0, 0.04) overlay)
- Z-index: -1 (behind all content)

**Glassmorphism:**
- Background: rgba(0, 255, 65, 0.05) to rgba(0, 255, 65, 0.15)
- Border: 1px solid rgba(0, 255, 65, 0.3)
- Backdrop-filter: blur(10px)
- Applied to: modals, floating panels, code editor headers

**Glow Effects:**
- **Buttons on hover:** 0 4px 12px rgba(0, 255, 65, 0.2)
- **Cards on hover:** 0 8px 24px rgba(0, 255, 65, 0.15)
- **Status indicators:** 0 0 10px currentColor
- **Focus rings:** 0 0 0 3px rgba(0, 255, 65, 0.3)

**Transitions:**
- **Default:** all 0.3s ease
- **Transform:** transform 0.3s ease
- **Color changes:** background-color 0.2s ease, border-color 0.2s ease
- **NO animations** except: matrix background, status indicator pulse, subtle hover effects

**Loading States:**
- Spinner: Rotating matrix green circle (border-4 border-t-transparent)
- Progress bars: Matrix green fill on dark gray track
- Skeleton loaders: Pulse animation with rgba(0, 255, 65, 0.1)

---

## Application-Specific Layouts

**Dashboard:**
- Stats grid: 4 columns, auto-fit minmax(280px, 1fr), 25px gap
- Two-column layout below stats: Quick actions (left) + Activity/Running bots (right)
- Each section: Card container with h3 header, 20px bottom margin

**Bot Generator Wizard:**
- Centered container, max-width 900px
- Step indicators: Top, centered, prominent
- Form panels: Single column, generous spacing (24px between groups)
- Preview panel: Right sidebar on desktop (sticky), bottom on mobile
- Action buttons: Right-aligned, 15px gap between prev/next

**File Manager:**
- Three-column layout: File tree (250px) | Editor (flex-1) | Preview/Actions (300px)
- Toolbar: Top, 60px height, glassmorphic background
- Editor: Monaco/CodeMirror with matrix green syntax theme
- Line numbers: rgba(0, 255, 65, 0.4)

**Terminal:**
- Full-width console area, minimum 400px height
- Quick command buttons: Horizontal scroll on mobile, wrap on desktop
- Command input: Bottom-fixed, prominent, with send button
- Output area: Auto-scroll to bottom, max-height with scroll

**Projects Grid:**
- Card-based layout: 3 columns desktop, 2 tablet, 1 mobile
- Each card: 300px min-height, padding 24px
- Hover: Lift effect + glow
- Actions: Top-right corner, icon buttons

---

## Micro-interactions

- **Button clicks:** Brief scale(0.98) then return
- **Card hovers:** translateY(-5px) + shadow glow
- **Status changes:** Fade transition (0.3s)
- **Tab switches:** Content fade-in (0.2s)
- **Form validation:** Shake animation on error, checkmark on success
- **Code generation progress:** Stepped progress bar with percentage
- **Bot start/stop:** Status badge color transition

---

## Accessibility

- **Focus indicators:** 3px matrix green outline with 0.3 opacity
- **Color contrast:** All text meets WCAA AA standards against dark backgrounds
- **Keyboard navigation:** Full support, visible focus states
- **Screen reader labels:** All interactive elements properly labeled
- **Error states:** Text + color + icon indicators

---

## Images

No hero images needed - this is a utility application. The Matrix background animation serves as the visual anchor. All visual interest comes from the cyberpunk UI treatment, glassmorphic effects, and animated components.

**Icon Usage:**
- Font Awesome 6.4.0 for all UI icons
- Consistent 1.1rem sizing for nav icons
- 2rem for action card icons
- Matrix green color throughout