<template>
  <div class="asset-library">
    <!-- Library Header -->
    <div class="library-header">
      <h3 class="library-title">Asset Library</h3>
      <div class="library-controls">
        <button
          @click="activeTab = 'videos'"
          :class="['tab-button', { active: activeTab === 'videos' }]"
        >
          Videos ({{ videoAssets.length }})
        </button>
        <button
          @click="activeTab = 'audio'"
          :class="['tab-button', { active: activeTab === 'audio' }]"
        >
          Audio ({{ audioAssets.length }})
        </button>
        <button
          @click="activeTab = 'images'"
          :class="['tab-button', { active: activeTab === 'images' }]"
        >
          Images ({{ imageAssets.length }})
        </button>
      </div>
    </div>

    <!-- Asset Grid -->
    <div class="asset-grid" v-if="activeTab === 'videos' && videoAssets.length > 0">
      <div
        v-for="asset in videoAssets"
        :key="asset.id"
        class="asset-item video-asset"
        draggable
        @dragstart="handleDragStart($event, asset)"
        @click="selectAsset(asset)"
        :class="{ selected: selectedAsset?.id === asset.id }"
      >
        <div class="asset-thumbnail">
          <img v-if="asset.thumbnailUrl" :src="asset.thumbnailUrl" :alt="asset.name" />
          <div v-else class="thumbnail-placeholder">
            <span>🎥</span>
          </div>
        </div>
        <div class="asset-info">
          <div class="asset-name">{{ asset.name }}</div>
          <div class="asset-meta">
            <span>{{ asset.width }}×{{ asset.height }}</span>
            <span>{{ formatDuration(asset.duration) }}</span>
            <span>{{ formatFileSize(asset.fileSize) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="asset-grid" v-else-if="activeTab === 'audio' && audioAssets.length > 0">
      <div
        v-for="asset in audioAssets"
        :key="asset.id"
        class="asset-item audio-asset"
        draggable
        @dragstart="handleDragStart($event, asset)"
        @click="selectAsset(asset)"
        :class="{ selected: selectedAsset?.id === asset.id }"
      >
        <div class="asset-thumbnail">
          <div class="audio-visualization">
            <canvas :ref="(el) => setWaveformCanvas(el as HTMLCanvasElement | null, asset.id)" width="120" height="60"></canvas>
          </div>
        </div>
        <div class="asset-info">
          <div class="asset-name">{{ asset.name }}</div>
          <div class="asset-meta">
            <span>{{ formatDuration(asset.duration) }}</span>
            <span>{{ formatFileSize(asset.fileSize) }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="asset-grid" v-else-if="activeTab === 'images' && imageAssets.length > 0">
      <div
        v-for="asset in imageAssets"
        :key="asset.id"
        class="asset-item image-asset"
        draggable
        @dragstart="handleDragStart($event, asset)"
        @click="selectAsset(asset)"
        :class="{ selected: selectedAsset?.id === asset.id }"
      >
        <div class="asset-thumbnail">
          <img :src="asset.url" :alt="asset.name" />
        </div>
        <div class="asset-info">
          <div class="asset-name">{{ asset.name }}</div>
          <div class="asset-meta">
            <span>{{ asset.width }}×{{ asset.height }}</span>
            <span>{{ formatFileSize(asset.fileSize) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="empty-state">
      <div class="empty-icon">📁</div>
      <div class="empty-text">No {{ activeTab }} assets</div>
      <div class="empty-subtext">Import files to see them here</div>
      <button @click="handleImport" class="import-button-large">
        📁 Import Files
      </button>
    </div>

    <!-- Asset Preview (when selected) -->
    <div v-if="selectedAsset && showPreview" class="asset-preview">
      <div class="preview-header">
        <h4>{{ selectedAsset.name }}</h4>
        <button @click="closePreview" class="close-preview">×</button>
      </div>
      <div class="preview-content">
        <div v-if="selectedAsset.type === 'video'" class="video-preview">
          <video :src="selectedAsset.url" controls class="preview-video"></video>
        </div>
        <div v-else-if="selectedAsset.type === 'audio'" class="audio-preview">
          <audio :src="selectedAsset.url" controls class="preview-audio"></audio>
        </div>
        <div v-else-if="selectedAsset.type === 'image'" class="image-preview">
          <img :src="selectedAsset.url" :alt="selectedAsset.name" class="preview-image" />
        </div>
      </div>
      <div class="preview-details">
        <div class="detail-row">
          <span class="detail-label">Type:</span>
          <span class="detail-value">{{ selectedAsset.type }}</span>
        </div>
        <div v-if="selectedAsset.width && selectedAsset.height" class="detail-row">
          <span class="detail-label">Resolution:</span>
          <span class="detail-value">{{ selectedAsset.width }}×{{ selectedAsset.height }}</span>
        </div>
        <div v-if="selectedAsset.duration" class="detail-row">
          <span class="detail-label">Duration:</span>
          <span class="detail-value">{{ formatDuration(selectedAsset.duration) }}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Size:</span>
          <span class="detail-value">{{ formatFileSize(selectedAsset.fileSize) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const emit = defineEmits<{
  assetDropped: [asset: Asset, trackId: string]
  close: []
  import: []
}>()

interface Asset {
  id: string
  name: string
  url: string
  type: 'video' | 'audio' | 'image'
  fileSize: number
  width?: number
  height?: number
  duration?: number
  thumbnailUrl?: string
  waveformData?: number[]
}

// Component props (defined for parent component integration)
defineProps<{
  isVisible: boolean
}>()


// State
const activeTab = ref<'videos' | 'audio' | 'images'>('videos')
const selectedAsset = ref<Asset | null>(null)
const showPreview = ref(false)
const waveformCanvases = ref<Record<string, HTMLCanvasElement>>({})

// Asset collections
const assets = ref<Asset[]>([])

// Computed properties
const videoAssets = computed(() => assets.value.filter((asset: Asset) => asset.type === 'video'))
const audioAssets = computed(() => assets.value.filter((asset: Asset) => asset.type === 'audio'))
const imageAssets = computed(() => assets.value.filter((asset: Asset) => asset.type === 'image'))

// Methods
const selectAsset = (asset: Asset) => {
  selectedAsset.value = asset
  showPreview.value = true
}

const closePreview = () => {
  showPreview.value = false
  selectedAsset.value = null
}

const handleImport = () => {
  (emit as any)('import')
}

const handleDragStart = (event: DragEvent, asset: Asset) => {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/json', JSON.stringify(asset))
    event.dataTransfer.effectAllowed = 'copy'
  }
}

const setWaveformCanvas = (el: HTMLCanvasElement | null, assetId: string): void => {
  if (el) {
    waveformCanvases.value[assetId] = el
    drawWaveform(assetId)
  }
}

const drawWaveform = (assetId: string) => {
  const asset = assets.value.find((a: Asset) => a.id === assetId)
  const canvas = waveformCanvases.value[assetId]

  if (!asset || !canvas || !asset.waveformData) return

  const ctx = canvas.getContext('2d')!
  const width = canvas.width
  const height = canvas.height

  // Clear canvas
  ctx.clearRect(0, 0, width, height)

  // Draw waveform
  ctx.fillStyle = 'rgba(59, 130, 246, 0.8)'
  const barWidth = width / asset.waveformData.length

  asset.waveformData.forEach((amplitude: number, index: number) => {
    const barHeight = (amplitude * height) / 2
    const x = index * barWidth
    const y = (height - barHeight) / 2

    ctx.fillRect(x, y, Math.max(1, barWidth - 1), barHeight)
  })
}

const formatDuration = (seconds: number): string => {
  if (!seconds) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

// Add asset to library (called from parent)
const addAsset = (file: File, metadata: any) => {
  const asset: Asset = {
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    name: file.name,
    url: URL.createObjectURL(file),
    type: file.type.startsWith('audio/') ? 'audio' : file.type.startsWith('image/') ? 'image' : 'video',
    fileSize: file.size,
    width: metadata.width,
    height: metadata.height,
    duration: metadata.duration
  }

  assets.value.push(asset)

  // Generate thumbnail for videos
  if (asset.type === 'video') {
    generateThumbnail(asset)
  }

  // Generate waveform for audio
  if (asset.type === 'audio') {
    generateWaveform(asset)
  }
}

const generateThumbnail = async (asset: Asset) => {
  return new Promise<void>((resolve) => {
    const video = document.createElement('video')
    video.src = asset.url
    video.currentTime = 1

    video.onloadeddata = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 90

      const ctx = canvas.getContext('2d')!
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      asset.thumbnailUrl = canvas.toDataURL('image/jpeg', 0.8)
      resolve()
    }

    video.onerror = () => resolve()
  })
}

const generateWaveform = async (asset: Asset) => {
  return new Promise<void>((resolve) => {
    const audio = document.createElement('audio')
    audio.src = asset.url

    audio.onloadedmetadata = () => {
      const audioContext = new AudioContext()
      const source = audioContext.createMediaElementSource(audio)

      // Create analyser for waveform data
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)

      const bufferLength = analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)

      // Generate waveform data
      analyser.getByteFrequencyData(dataArray)
      asset.waveformData = Array.from(dataArray.slice(0, 60)) // Sample first 60 values

      resolve()
    }

    audio.onerror = () => resolve()
  })
}

// Expose methods to parent component
defineExpose({
  addAsset
})
</script>

<style scoped>
.asset-library {
  @apply bg-gray-800 border-r border-gray-700 flex flex-col h-full;
  width: 320px;
}

.library-header {
  @apply p-4 border-b border-gray-700;
}

.library-title {
  @apply text-lg font-semibold text-white;
}

.library-controls {
  @apply flex gap-2;
}

.tab-button {
  @apply px-3 py-1 text-xs rounded border transition-colors;
  @apply bg-gray-700 text-gray-300 border-gray-600;
}

.tab-button:hover {
  @apply bg-gray-600 text-white;
}

.tab-button.active {
  @apply bg-blue-600 text-white border-blue-500;
}

.asset-grid {
  @apply flex-1 p-4 overflow-y-auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.asset-item {
  @apply bg-gray-700 rounded-lg overflow-hidden cursor-pointer transition-all;
  @apply border border-gray-600 hover:border-gray-500;
}

.asset-item:hover {
  @apply transform -translate-y-1 shadow-lg;
}

.asset-item.selected {
  @apply border-blue-500 bg-blue-900 bg-opacity-20;
}

.asset-thumbnail {
  @apply aspect-video bg-gray-600 flex items-center justify-center;
  position: relative;
}

.asset-thumbnail img {
  @apply w-full h-full object-cover;
}

.thumbnail-placeholder {
  @apply text-2xl;
}

.audio-visualization {
  @apply w-full h-full flex items-center justify-center;
}

.waveform-canvas {
  @apply w-full h-full;
  image-rendering: pixelated;
}

.asset-info {
  @apply p-3;
}

.asset-name {
  @apply text-sm font-medium text-white truncate mb-1;
}

.asset-meta {
  @apply flex flex-col gap-1 text-xs text-gray-400;
}

.empty-state {
  @apply flex-1 flex flex-col items-center justify-center text-gray-400 p-8;
}

.empty-icon {
  @apply text-4xl mb-4;
}

.empty-text {
  @apply text-lg font-medium mb-2;
}

.empty-subtext {
  @apply text-sm text-center mb-4;
}

.import-button-large {
  @apply px-6 py-3 text-base bg-blue-600 hover:bg-blue-700 text-white rounded-lg;
  @apply transition-colors cursor-pointer font-medium;
  @apply shadow-lg hover:shadow-xl;
}

.asset-preview {
  @apply absolute top-0 left-0 w-full h-full bg-gray-900 z-50 flex flex-col;
}

.preview-header {
  @apply flex justify-between items-center p-4 border-b border-gray-700;
}

.preview-header h4 {
  @apply text-lg font-semibold text-white;
}

.close-preview {
  @apply text-gray-400 hover:text-white text-2xl leading-none;
  @apply bg-none border-none cursor-pointer;
}

.preview-content {
  @apply flex-1 p-4 flex items-center justify-center;
}

.preview-video, .preview-audio {
  @apply max-w-full max-h-full;
}

.preview-image {
  @apply max-w-full max-h-full object-contain;
}

.preview-details {
  @apply p-4 border-t border-gray-700;
}

.detail-row {
  @apply flex justify-between items-center mb-2;
}

.detail-label {
  @apply text-gray-400 text-sm;
}

.detail-value {
  @apply text-white text-sm font-medium;
}
</style>
