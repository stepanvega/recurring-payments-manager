import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import '@/i18n/i18n'
import { router } from '@/router'
import { AuthProvider } from '@/state/auth/AuthContext'
import { UserPreferencesProvider } from '@/state/preferences/UserPreferencesContext'
import { ThemeProvider } from '@/state/theme/ThemeContext'
import '@/styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <UserPreferencesProvider>
          <RouterProvider router={router} />
        </UserPreferencesProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>,
)

