/// <reference types="vite/client" />

// Vue module declaration for the specific functions used in this project
declare module 'vue' {
  export function createApp(rootComponent: any): any
  export function ref<T>(value?: T): any
  export function computed<T>(getter: () => T): any
  export function reactive<T extends object>(target: T): T
  export function watch<T>(source: any, callback: any, options?: any): any
  export function onMounted(callback: () => void): void
  export function onUnmounted(callback: () => void): void
  export function defineProps<T>(): T
  export function defineEmits<T>(): T
  export function defineExpose<T>(exposed: T): void
}

