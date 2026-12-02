import Button from '@mui/material/Button'
import { createLink } from '@tanstack/react-router'

/** MUI Button that navigates like a router Link, with type-checked `to`/`search`. */
export const ButtonLink = createLink(Button)
