import { createTheme } from '@mui/material/styles'

/**
 * Application theme. Every MUI component reads its colors, typography and shape from here,
 * so restyle the app by changing this file rather than individual components.
 *
 * Both a light (default: white + orange) and a dark color scheme are defined. MUI exposes the
 * values as CSS variables, so switching scheme with `useColorScheme().setMode()` is instant and
 * the choice is remembered in localStorage.
 */
const orange = {
  main: '#f57c00',
  light: '#ffa040',
  dark: '#bb4d00',
  contrastText: '#ffffff',
}

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: orange,
        secondary: { main: '#455a64' },
        background: { default: '#ffffff', paper: '#ffffff' },
        divider: 'rgba(245, 124, 0, 0.18)',
      },
    },
    dark: {
      palette: {
        primary: { ...orange, main: '#ff9800', contrastText: '#1a1a1a' },
        secondary: { main: '#90a4ae' },
        background: { default: '#121212', paper: '#1c1c1c' },
        divider: 'rgba(255, 152, 0, 0.24)',
      },
    },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    h4: { fontWeight: 700 },
    h5: { fontWeight: 700 },
    h6: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
      styleOverrides: {
        root: ({ theme }) => ({
          borderBottom: `1px solid ${theme.vars.palette.divider}`,
          backgroundColor: theme.vars.palette.background.paper,
        }),
      },
    },
    MuiPaper: {
      styleOverrides: {
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.divider }),
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
    },
    MuiTextField: {
      defaultProps: { fullWidth: true },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600 },
      },
    },
  },
})
