import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AuthState, Escola, Usuario } from '@/types';

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      usuario: null,
      escola: null,
      token: null,
      estaAutenticado: false,
      login: (token, usuario, escola) =>
        set({ token, usuario, escola, estaAutenticado: true }),
      logout: () =>
        set({ usuario: null, escola: null, token: null, estaAutenticado: false }),
    }),
    {
      name: 'escola-virtual-auth',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
