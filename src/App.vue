<template>
  <div class="app-container">
    <!-- Asset Library Sidebar -->
    <AssetLibrary
      ref="assetLibrary"
      :is-visible="showAssetLibrary"
      @asset-dropped="handleAssetDrop"
      @import="handleImportFromLibrary"
      class="asset-library-sidebar"
    />

    <div
      class="video-editor"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
      :class="{ 'drag-over': isDragOver }"
    >
    <!-- Toolbar -->
    <div class="toolbar">
      <button
        @click="handleAddVideoClip"
        :disabled="isImporting"
        :class="['btn', { 'opacity-50 cursor-not-allowed': isImporting }]"
      >
        {{ isImporting ? 'Importing...' : 'Add Video' }}
      </button>

      <!-- Error message -->
      <div v-if="importError" class="ml-4 text-red-400 text-sm bg-red-900 bg-opacity-20 px-3 py-1 rounded">
        {{ importError }}
      </div>
      <button @click="playPause" class="btn">
        {{ editorState.isPlaying ? 'Pause' : 'Play' }}
      </button>
      <button
        @click="splitClipAtPlayhead"
        :disabled="!canSplit"
        :class="['btn', { 'opacity-50 cursor-not-allowed': !canSplit }]"
        :title="canSplit ? 'Split at Playhead (Ctrl+S)' : 'Position playhead inside a clip to split'"
      >
        Split Clip
      </button>
      <div class="relative">
        <button @click="showTransitionMenu = !showTransitionMenu" class="btn">
          Add Transition
        </button>
        <div v-if="showTransitionMenu" class="absolute top-full left-0 mt-2 bg-gray-800 border border-gray-600 rounded-md shadow-lg z-50 min-w-[200px]">
          <button
            v-for="transitionType in ['fade-to-black', 'dip-to-white', 'dip-to-black']"
            :key="transitionType"
            @click="addTransitionAtCurrentTime(transitionType)"
            class="block w-full px-4 py-2 text-left hover:bg-gray-700 capitalize"
          >
            {{ transitionType.replace('-', ' ') }}
          </button>
        </div>
      </div>
      <button @click="showExportDialog = true" class="btn" :disabled="editorState.clips.length === 0">
        Export
      </button>

      <!-- Snap to Grid Toggle -->
      <button
        @click="editorState.snapToGrid = !editorState.snapToGrid"
        :class="['btn', editorState.snapToGrid ? 'bg-blue-600' : 'bg-gray-600']"
        :title="editorState.snapToGrid ? 'Disable snap to grid' : 'Enable snap to grid'"
      >
        {{ editorState.snapToGrid ? '⊞' : '⊟' }}
      </button>

      <!-- Time Display Mode Toggle -->
      <button
        @click="timeDisplayMode = timeDisplayMode === 'seconds' ? 'frames' : 'seconds'"
        :class="['btn', timeDisplayMode === 'frames' ? 'bg-purple-600' : 'bg-gray-600']"
        :title="timeDisplayMode === 'frames' ? 'Show seconds' : 'Show frames'"
      >
        {{ timeDisplayMode === 'frames' ? 'SEC' : 'FRM' }}
      </button>

      <!-- Timeline Zoom Controls -->
      <div class="flex items-center gap-2 ml-4">
        <button
          @click="zoomTimeline('out')"
          :disabled="timelineZoom <= 0.5"
          class="btn-secondary text-xs px-2 py-1"
          title="Zoom Out"
        >
          −
        </button>
        <span class="text-xs text-gray-400 min-w-[3rem] text-center">
          {{ Math.round(timelineZoom * 100) }}%
        </span>
        <button
          @click="zoomTimeline('in')"
          :disabled="timelineZoom >= 3"
          class="btn-secondary text-xs px-2 py-1"
          title="Zoom In"
        >
          +
        </button>
        <button
          @click="zoomTimeline('fit')"
          class="btn-secondary text-xs px-2 py-1"
          title="Fit to View"
        >
          Fit
        </button>
        <button
          @click="zoomTimeline('reset')"
          class="btn-secondary text-xs px-2 py-1"
          title="Reset Zoom (100%)"
        >
          1:1
        </button>
      </div>

      <div class="flex-1"></div>

      <!-- Video Metadata Display -->
      <div v-if="selectedClip" class="text-xs text-gray-300 bg-gray-800 px-3 py-1 rounded mr-4">
        <div class="flex items-center gap-4">
          <span>{{ selectedClip.width }}×{{ selectedClip.height }}</span>
          <span>{{ selectedClip.fps }}fps</span>
          <span>{{ formatTime(selectedClip.originalDuration) }}</span>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <span class="text-sm text-gray-400">
          {{ formatTimeForDisplay(editorState.currentTime) }} / {{ formatTimeForDisplay(editorState.totalDuration) }}
        </span>
      </div>
    </div>

    <!-- Preview Area -->
    <div class="preview-area">
      <video
        ref="previewVideo"
        class="video-preview"
        v-if="currentVideoUrl"
        @loadedmetadata="onVideoLoad"
        @timeupdate="onTimeUpdate"
      >
        <source :src="currentVideoUrl" type="video/mp4">
      </video>
      <div v-else class="text-gray-500">
        No video loaded. Click "Add Video" to get started.
      </div>
    </div>

    <!-- Timeline -->
    <div class="timeline">
      <!-- Timeline Header -->
      <div class="timeline-header">
        <div class="sequence-tabs">
          <div class="sequence-tab active">
            <span class="sequence-tab-close">×</span>
            <span>Main</span>
            <span class="sequence-tab-menu">≡</span>
          </div>
        </div>
        
        <div class="timeline-header-controls">
          <div class="timecode-display">
            {{ formatTimecode(editorState.currentTime) }}
          </div>

          <div class="timeline-tools">
            <button 
              :class="['tool-button', { active: activeTool === 'select' }]" 
              @click="activeTool = 'select'"
              title="Selection Tool"
            >
              ↖
            </button>
            <button 
              :class="['tool-button', { active: activeTool === 'razor' }]" 
              @click="activeTool = 'razor'"
              title="Razor/Cut Tool"
            >
              ✂
            </button>
            <button 
              :class="['tool-button', { active: activeTool === 'hand' }]" 
              @click="activeTool = 'hand'"
              title="Hand Tool"
            >
              ✋
            </button>
          </div>
        </div>
      </div>

      <!-- Timeline Ruler -->
      <div class="timeline-ruler">
        <div
          v-for="marker in timeMarkers"
          :key="marker.time"
          class="timeline-marker"
          :class="{ 'major': marker.isMajor }"
          :style="{ left: `${(marker.time / editorState.totalDuration) * 100}%` }"
        >
          <div class="marker-line"></div>
          <div class="marker-label">{{ marker.label }}</div>
        </div>
      </div>

      <!-- Timeline Content Area -->
      <div class="timeline-content">
        <!-- Left sidebar with track list -->
        <div class="tracks-sidebar">
          <div
            v-for="track in editorState.tracks"
            :key="track.id"
            class="track-item"
            :class="{
              'selected': editorState.selectedTrackId === track.id,
              'video-track': track.type === 'video',
              'audio-track': track.type === 'audio'
            }"
            @click="selectTrack(track.id)"
          >
            <div class="track-info">
              <div class="track-number">{{ track.name }}</div>
            </div>
            <div class="track-controls">
              <button
                @click.stop="toggleTrackLock(track.id)"
                :class="['track-icon', { 'active': track.locked }]"
                :title="track.locked ? 'Unlock track' : 'Lock track'"
              >
                {{ track.locked ? '🔒' : '🔓' }}
              </button>
              <button
                v-if="track.type === 'audio'"
                @click.stop="toggleTrackMute(track.id)"
                :class="['track-icon', { 'active': track.muted }]"
                :title="track.muted ? 'Unmute track' : 'Mute track'"
              >
                {{ track.muted ? 'M' : 'M' }}
              </button>
              <button
                v-if="track.type === 'audio'"
                @click.stop="toggleTrackSolo(track.id)"
                :class="['track-icon', { 'active': track.solo }]"
                :title="track.solo ? 'Unsolo track' : 'Solo track'"
              >
                S
              </button>
              <button
                @click.stop="toggleTrackVisibility(track.id)"
                :class="['track-icon', { 'active': !track.visible }]"
                :title="track.visible ? 'Hide track' : 'Show track'"
              >
                {{ track.visible ? '👁' : '👁' }}
              </button>
            </div>
          </div>
        </div>

      <div
        ref="timelineTrack"
        class="timeline-container"
        @click="handleTimelineClick"
        @mousedown="startTimelineDrag"
        @mousemove="handleTimelineHover"
        @mouseleave="hideTimeTooltip"
      >
        <div class="timeline-track">
          <!-- Clips for all tracks (positioned absolutely across entire timeline) -->
          <div
            v-for="clip in editorState.clips"
            :key="`clip-${clip.id}`"
            :class="[
              'video-clip',
              { selected: editorState.selectedClipIndex === getClipGlobalIndex(clip.id) },
              { 'can-split': canSplitClip(clip) }
            ]"
            :style="{
              left: `${(clip.startTime / editorState.totalDuration) * 100}%`,
              width: `${((clip.endTime - clip.startTime) / editorState.totalDuration) * 100}%`,
              top: `${getClipTopPosition(clip.trackId)}px`,
              height: `${getClipHeight(clip.trackId)}px`,
              backgroundColor: clip.color || getTrackColor(clip.trackId)
            }"
            @click="handleSelectClip(getClipGlobalIndex(clip.id))"
            @contextmenu="handleClipRightClick($event, getClipGlobalIndex(clip.id))"
            @mousedown="startDrag($event, getClipGlobalIndex(clip.id), 'move')"
          >
              <!-- Clip Content -->
              <div class="clip-content">
                <div class="clip-name truncate">{{ clip.name }}</div>
                <div class="clip-info text-xs opacity-75">
                  {{ formatTime(clip.endTime - clip.startTime) }}
                </div>
                <!-- Waveform Preview for Audio Clips -->
                <div
                  v-if="getTrackForClip(clip.id)?.type === 'audio' && clip.waveformData"
                  class="waveform-preview"
                >
                  <canvas
                    :ref="(el) => setWaveformCanvas(el as HTMLCanvasElement | null, clip.id)"
                    :width="getWaveformWidth(clip)"
                    :height="20"
                    class="waveform-canvas"
                  ></canvas>
                </div>
                <!-- Thumbnail Preview for Video Clips -->
                <div
                  v-else-if="getTrackForClip(clip.id)?.type === 'video' && clip.thumbnailUrl"
                  class="thumbnail-preview"
                >
                  <img :src="clip.thumbnailUrl" :alt="clip.name" class="clip-thumbnail" />
                </div>
              </div>

              <!-- Trim Handles -->
              <div
                class="trim-handle trim-start"
                @mousedown.stop="startDrag($event, getClipGlobalIndex(clip.id), 'trim-start')"
              ></div>
              <div
                class="trim-handle trim-end"
                @mousedown.stop="startDrag($event, getClipGlobalIndex(clip.id), 'trim-end')"
              ></div>

              <!-- Resize Indicator -->
              <div class="resize-indicator"></div>
            </div>
          
          <!-- Playhead (shared across all tracks) -->
          <div
            class="playhead"
            :style="{ left: `${(editorState.currentTime / editorState.totalDuration) * 100}%` }"
            @mousedown="startPlayheadDrag"
          >
            <div class="playhead-line"></div>
            <div class="playhead-marker"></div>
          </div>

          <!-- Transitions (shared across all tracks) -->
          <div
            v-for="(transition, index) in editorState.transitions"
            :key="`transition-${index}`"
            :class="[
              'transition-overlay',
              `transition-${transition.type}`
            ]"
            :style="{
              left: `${(transition.time / editorState.totalDuration) * 100}%`,
              width: `${(transition.duration / editorState.totalDuration) * 100}%`
            }"
          >
          </div>
          </div>

          <!-- Track rows for visual background -->
          <div class="tracks-container">
            <div
              v-for="track in editorState.tracks"
              :key="track.id"
              class="track-row"
              :class="{
                'selected': editorState.selectedTrackId === track.id,
                'hidden': !track.visible,
                'locked': track.locked,
                'video-track': track.type === 'video',
                'audio-track': track.type === 'audio'
              }"
              :style="{ height: `${track.height}px` }"
            >
            </div>
          </div>
        </div>
      </div>

      <!-- Zoom Scrollbar -->
      <div class="timeline-zoom-container">
        <input 
          type="range" 
          v-model="timelineZoom" 
          min="0.1" 
          max="5" 
          step="0.1"
          class="timeline-zoom-slider"
          @input="updateTimelineTransform"
        />
      </div>
      </div>

      <!-- Time Tooltip -->
      <div
        v-if="showTimeTooltip && hoveredTime !== null"
        class="time-tooltip"
        :style="{ left: tooltipPosition.x + 'px', top: tooltipPosition.y + 'px' }"
      >
        {{ formatTime(hoveredTime) }}
      </div>
    </div>

    <!-- Context Menu -->
    <div
      v-if="showClipContextMenu && contextMenuClipIndex !== null"
      class="context-menu fixed bg-gray-800 border border-gray-600 rounded-md shadow-lg z-50 min-w-[160px]"
      :style="{ left: contextMenuPosition.x + 'px', top: contextMenuPosition.y + 'px' }"
    >
      <button
        @click="splitClipAtIndex(contextMenuClipIndex)"
        class="block w-full px-4 py-2 text-left hover:bg-gray-700 text-white"
      >
        ✂️ Split at Playhead
      </button>
      <button
        @click="deleteClip(contextMenuClipIndex)"
        class="block w-full px-4 py-2 text-left hover:bg-gray-700 text-red-400"
      >
        🗑️ Delete Clip
      </button>
      <button
        @click="duplicateClipAtIndex(contextMenuClipIndex)"
        class="block w-full px-4 py-2 text-left hover:bg-gray-700 text-white"
      >
        📋 Duplicate
      </button>
    </div>

    <!-- Export Dialog -->
    <div
      v-if="showExportDialog"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 export-dialog-overlay"
      @click.self="showExportDialog = false"
    >
      <div class="bg-gray-800 rounded-lg p-6 w-96 max-w-[90vw]">
        <h3 class="text-lg font-semibold text-white mb-4">Export Video</h3>

        <!-- Quality Selection -->
        <div class="mb-6">
          <label class="block text-sm font-medium text-gray-300 mb-3">Export Quality</label>
          <div class="space-y-2">
            <label
              v-for="quality in exportQualities"
              :key="quality.name"
              class="flex items-center p-3 rounded border cursor-pointer export-quality-option"
              :class="selectedExportQuality.name === quality.name
                ? 'border-blue-500 bg-blue-900 bg-opacity-20'
                : 'border-gray-600 hover:border-gray-500'"
              @click="selectedExportQuality = quality"
            >
              <input
                type="radio"
                :value="quality"
                v-model="selectedExportQuality"
                class="mr-3 text-blue-600"
              >
              <div class="flex-1">
                <div class="font-medium text-white">{{ quality.name }}</div>
                <div class="text-sm text-gray-400">{{ quality.description }}</div>
              </div>
              <div class="text-right text-sm text-gray-400">
                {{ (quality.bitrate / 1000000).toFixed(1) }} Mbps
              </div>
            </label>
          </div>
        </div>

        <!-- Export Progress (if exporting) -->
        <div v-if="isExporting" class="mb-4">
          <div class="flex justify-between text-sm text-gray-300 mb-2">
            <span>Exporting...</span>
            <span>{{ Math.round(exportProgress) }}%</span>
          </div>
          <div class="w-full bg-gray-700 rounded-full h-2">
            <div
              class="bg-blue-600 h-2 rounded-full export-progress-bar"
              :style="{ width: `${exportProgress}%` }"
            ></div>
          </div>
        </div>

        <!-- Error Message -->
        <div v-if="exportError" class="mb-4 p-3 bg-red-900 bg-opacity-20 border border-red-600 rounded text-red-400 text-sm">
          {{ exportError }}
        </div>

        <!-- Dialog Actions -->
        <div class="flex justify-end gap-3">
          <button
            @click="showExportDialog = false"
            :disabled="isExporting"
            class="px-4 py-2 text-gray-300 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            @click="exportVideo"
            :disabled="isExporting || editorState.clips.length === 0"
            class="btn"
          >
            {{ isExporting ? 'Exporting...' : 'Start Export' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useVideoEditor, type VideoClip } from './composables/useVideoEditor'
import AssetLibrary from './components/AssetLibrary.vue'

const previewVideo = ref<HTMLVideoElement>()
const timelineTrack = ref<HTMLElement>()
const assetLibrary = ref<InstanceType<typeof AssetLibrary>>()
const showAssetLibrary = ref(true)

const editorStore = useVideoEditor()

const {
  state: editorState,
  selectedClip,
  addVideoClip,
  addImageClip,
  selectClip,
  selectTrack,
  trimClip,
  moveClip,
  removeClip,
  duplicateClip,
  splitClip,
  addTransition,
  updateClipMetadata
} = editorStore

const currentVideoUrl = ref('')
const showTransitionMenu = ref(false)
const isImporting = ref(false)
const importError = ref('')
const showClipContextMenu = ref(false)
const contextMenuPosition = ref({ x: 0, y: 0 })
const contextMenuClipIndex = ref<number | null>(null)
const isDragOver = ref(false)
const timelineZoom = ref(1)
const timeDisplayMode = ref<'seconds' | 'frames'>('seconds')
const showDetailedMarkers = ref(true)
const hoveredTime = ref<number | null>(null)
const showTimeTooltip = ref(false)
const tooltipPosition = ref({ x: 0, y: 0 })
const activeTool = ref<'select' | 'razor' | 'hand'>('select')

// Export functionality
const isExporting = ref(false)
const exportProgress = ref(0)
const exportError = ref('')
const showExportDialog = ref(false)

// Export quality presets
const exportQualities = [
  {
    name: 'Low',
    bitrate: 1000000, // 1 Mbps
    description: '720p, suitable for web sharing'
  },
  {
    name: 'Medium',
    bitrate: 2500000, // 2.5 Mbps
    description: '1080p, good for general use'
  },
  {
    name: 'High',
    bitrate: 5000000, // 5 Mbps
    description: '1080p, high quality for professional use'
  }
]

const selectedExportQuality = ref(exportQualities[1]) // Default to Medium

// Computed properties for split functionality
const splittableClipIndex = computed(() => {
  if (!editorState.clips.length) return null

  for (let i = 0; i < editorState.clips.length; i++) {
    const clip = editorState.clips[i]
    if (editorState.currentTime >= clip.startTime && editorState.currentTime <= clip.endTime) {
      const relativeTime = editorState.currentTime - clip.startTime
      const clipDuration = clip.endTime - clip.startTime
      // Only allow splitting if playhead is not at the very beginning or end
      if (relativeTime > 0.1 && relativeTime < clipDuration - 0.1) {
        return i
      }
    }
  }
  return null
})

const canSplit = computed(() => splittableClipIndex.value !== null)

// Timeline markers for better time visualization
const timeMarkers = computed(() => {
  if (!editorState.totalDuration || !showDetailedMarkers.value) return []

  const markers = []
  const baseInterval = timelineZoom.value > 2 ? 0.5 : timelineZoom.value > 1 ? 1 : 2 // Adaptive interval based on zoom
  const maxMarkers = 20 // Prevent too many markers

  // Calculate optimal interval
  const totalMarkers = Math.ceil(editorState.totalDuration / baseInterval)
  const actualInterval = totalMarkers > maxMarkers
    ? Math.ceil(editorState.totalDuration / maxMarkers)
    : baseInterval

  for (let time = 0; time <= editorState.totalDuration; time += actualInterval) {
    markers.push({
      time,
      isMajor: time % (actualInterval * 5) === 0, // Every 5th marker is major
      label: formatTimeForDisplay(time)
    })
  }

  return markers
})

const formatTimeForDisplay = (seconds: number): string => {
  if (timeDisplayMode.value === 'frames') {
    const fps = 30 // Assume 30fps for frame calculation
    const frame = Math.round(seconds * fps)
    return frame.toString()
  }
  return formatTime(seconds)
}

// Helper functions for track-based operations

const getClipGlobalIndex = (clipId: string) => {
  return editorState.clips.findIndex(clip => clip.id === clipId)
}

const getClipTopPosition = (trackId: string) => {
  const trackIndex = editorState.tracks.findIndex(t => t.id === trackId)
  if (trackIndex === -1) return 0

  let topPosition = 0
  for (let i = 0; i < trackIndex; i++) {
    topPosition += editorState.tracks[i].height
  }
  return topPosition
}

const getClipHeight = (trackId: string) => {
  const track = editorState.tracks.find(t => t.id === trackId)
  return track ? track.height - 6 : 44 // Small padding for visual spacing
}

const getTrackColor = (trackId: string) => {
  const track = editorState.tracks.find(t => t.id === trackId)
  return track ? track.color : '#3b82f6'
}

const canSplitClip = (clip: VideoClip) => {
  const relativeTime = editorState.currentTime - clip.startTime
  const clipDuration = clip.endTime - clip.startTime
  return relativeTime > 0.1 && relativeTime < clipDuration - 0.1
}

const toggleTrackMute = (trackId: string) => {
  const trackIndex = editorState.tracks.findIndex(t => t.id === trackId)
  if (trackIndex !== -1) {
    editorState.tracks[trackIndex] = {
      ...editorState.tracks[trackIndex],
      muted: !editorState.tracks[trackIndex].muted
    }
  }
}

const toggleTrackVisibility = (trackId: string) => {
  const trackIndex = editorState.tracks.findIndex(t => t.id === trackId)
  if (trackIndex !== -1) {
    editorState.tracks[trackIndex] = {
      ...editorState.tracks[trackIndex],
      visible: !editorState.tracks[trackIndex].visible
    }
  }
}

const toggleTrackLock = (trackId: string) => {
  const trackIndex = editorState.tracks.findIndex(t => t.id === trackId)
  if (trackIndex !== -1) {
    editorState.tracks[trackIndex] = {
      ...editorState.tracks[trackIndex],
      locked: !editorState.tracks[trackIndex].locked
    }
  }
}

const toggleTrackSolo = (trackId: string) => {
  const trackIndex = editorState.tracks.findIndex(t => t.id === trackId)
  if (trackIndex !== -1) {
    editorState.tracks[trackIndex] = {
      ...editorState.tracks[trackIndex],
      solo: !editorState.tracks[trackIndex].solo
    }
  }
}

// Waveform and thumbnail handling
const waveformCanvases = ref<Record<string, HTMLCanvasElement>>({})

const setWaveformCanvas = (el: HTMLCanvasElement | null, clipId: string): void => {
  if (el) {
    waveformCanvases.value[clipId] = el
    drawWaveform(clipId)
  }
}

const drawWaveform = (clipId: string) => {
  const clip = editorState.clips.find(c => c.id === clipId)
  const canvas = waveformCanvases.value[clipId]

  if (!clip || !canvas || !clip.waveformData) return

  const ctx = canvas.getContext('2d')!
  const width = canvas.width
  const height = canvas.height

  // Clear canvas
  ctx.clearRect(0, 0, width, height)

  // Draw waveform
  ctx.fillStyle = 'rgba(59, 130, 246, 0.6)'
  const barWidth = width / clip.waveformData.length

  clip.waveformData.forEach((amplitude: number, index: number) => {
    const barHeight = (amplitude * height) / 2
    const x = index * barWidth
    const y = (height - barHeight) / 2

    ctx.fillRect(x, y, Math.max(1, barWidth - 1), barHeight)
  })
}

const getWaveformWidth = (clip: VideoClip) => {
  const clipWidth = (clip.endTime - clip.startTime) / editorState.totalDuration * 100
  return Math.max(100, clipWidth * 2) // Minimum 100px, scale with clip width
}

const getTrackForClip = (clipId: string) => {
  const clip = editorState.clips.find(c => c.id === clipId)
  return clip ? editorState.tracks.find(t => t.id === clip.trackId) : null
}


// File validation constants
const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024 // 2GB (suitable for professional video editing)
const SUPPORTED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/avi',
  'video/mov',
  'video/wmv',
  'video/flv',
  'video/mkv'
]

const SUPPORTED_AUDIO_TYPES = [
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/m4a',
  'audio/aac',
  'audio/flac',
  'audio/wma'
]

const SUPPORTED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/bmp',
  'image/webp',
  'image/svg+xml'
]

// File validation functions
const validateVideoFile = (file: File): string | null => {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return `File size (${(file.size / (1024 * 1024 * 1024)).toFixed(1)}GB) exceeds maximum limit of ${MAX_FILE_SIZE / (1024 * 1024 * 1024)}GB`
  }

  // Check file type
  if (!SUPPORTED_VIDEO_TYPES.includes(file.type)) {
    return `Unsupported file type: ${file.type}. Supported formats: MP4, WebM, AVI, MOV, WMV, FLV, MKV`
  }

  return null
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

// Drag and drop handlers
const handleDragOver = (e: DragEvent) => {
  e.preventDefault()
  e.stopPropagation()
  isDragOver.value = true
}

const handleDragLeave = (e: DragEvent) => {
  e.preventDefault()
  e.stopPropagation()
  // Only set to false if we're leaving the drop zone entirely
  if (!e.currentTarget || !(e.currentTarget as Element).contains(e.relatedTarget as Node)) {
    isDragOver.value = false
  }
}

const handleDrop = async (e: DragEvent) => {
  e.preventDefault()
  e.stopPropagation()
  isDragOver.value = false

  const files = Array.from(e.dataTransfer?.files || [])
  if (files.length === 0) return

  const videoFile = files[0]

  // Clear previous errors
  importError.value = ''

  // Validate file
  const validationError = validateVideoFile(videoFile)
  if (validationError) {
    importError.value = validationError
    return
  }

  try {
    isImporting.value = true

    // Add the video clip (now async)
    const clipId = await addVideoClip(videoFile)
    const clip = editorState.clips.find((c: VideoClip) => c.id === clipId)

    if (clip) {
      // Set the video URL for preview
      currentVideoUrl.value = clip.url

      // Add to asset library
      if (assetLibrary.value) {
        assetLibrary.value.addAsset(videoFile, {
          width: clip.width,
          height: clip.height,
          duration: clip.originalDuration,
          fps: clip.fps
        })
      }

      // Show success feedback
      console.log(`Successfully imported via drag & drop: ${videoFile.name} (${formatFileSize(videoFile.size)})`)
      console.log(`Video metadata: ${clip.width}x${clip.height}, ${clip.fps}fps, ${formatTime(clip.originalDuration)}`)

      // Auto-select the newly added clip
      const clipIndex = editorState.clips.findIndex((c: VideoClip) => c.id === clipId)
      if (clipIndex !== -1) {
        selectClip(clipIndex)
      }
    }
  } catch (error) {
    console.error('Error importing video file via drag & drop:', error)
    importError.value = `Failed to import ${videoFile.name}. The file may be corrupted or unsupported.`
  } finally {
    isImporting.value = false
  }
}

// Asset Library Integration
const handleAssetDrop = (asset: any, trackId: string) => {
  // Add the asset to the timeline
  if (asset.type === 'video') {
    addVideoClipFromAsset(asset, trackId)
  } else if (asset.type === 'audio') {
    addAudioClipFromAsset(asset, trackId)
  } else if (asset.type === 'image') {
    addImageClipFromAsset(asset, trackId)
  }
}

const addVideoClipFromAsset = async (asset: any, trackId: string) => {
  try {
    // Create a temporary file from the asset URL
    const response = await fetch(asset.url)
    const blob = await response.blob()
    const file = new File([blob], asset.name, { type: 'video/mp4' })

    await addVideoClip(file, trackId)
    console.log(`Added video clip ${asset.name} to track ${trackId}`)
  } catch (error) {
    console.error('Error adding video from asset:', error)
  }
}

const addAudioClipFromAsset = async (asset: any, trackId: string) => {
  try {
    // Create a temporary file from the asset URL
    const response = await fetch(asset.url)
    const blob = await response.blob()
    const file = new File([blob], asset.name, { type: 'audio/wav' })

    await addVideoClip(file, trackId)
    console.log(`Added audio clip ${asset.name} to track ${trackId}`)
  } catch (error) {
    console.error('Error adding audio from asset:', error)
  }
}

const addImageClipFromAsset = async (asset: any, trackId: string) => {
  try {
    // Create a temporary file from the asset URL
    const response = await fetch(asset.url)
    const blob = await response.blob()
    const file = new File([blob], asset.name, { type: 'image/png' })

    await addVideoClip(file, trackId)
    console.log(`Added image clip ${asset.name} to track ${trackId}`)
  } catch (error) {
    console.error('Error adding image from asset:', error)
  }
}

// Context menu handlers
const handleClipRightClick = (e: MouseEvent, clipIndex: number) => {
  e.preventDefault()
  e.stopPropagation()

  contextMenuClipIndex.value = clipIndex
  contextMenuPosition.value = { x: e.clientX, y: e.clientY }
  showClipContextMenu.value = true
}

const closeContextMenu = () => {
  showClipContextMenu.value = false
  contextMenuClipIndex.value = null
}

// Split functionality
const splitClipAtPlayhead = () => {
  console.log('splitClipAtPlayhead called')
  if (selectedClip.value && editorState.clips.length > 0) {
    const relativeTime = editorState.currentTime - selectedClip.value.startTime
    if (relativeTime > 0 && relativeTime < (selectedClip.value.endTime - selectedClip.value.startTime)) {
      console.log('Splitting clip at playhead:', { clipId: selectedClip.value.id, relativeTime })
      const result = splitClip(selectedClip.value.id, relativeTime)
      if (result) {
        console.log('Split result:', result)
        console.log('Selecting clip at index:', result.firstIndex)
        console.log('Clips after split:', editorState.clips.map(c => ({ id: c.id, startTime: c.startTime, endTime: c.endTime })))
        selectClip(result.firstIndex)
        console.log('Selected clip after split:', selectedClip.value)
      }
      closeContextMenu()
    }
  }
}

const splitClipAtIndex = (clipIndex: number) => {
  const clip = editorState.clips[clipIndex]
  if (clip) {
    const relativeTime = editorState.currentTime - clip.startTime
    const clipDuration = clip.endTime - clip.startTime

    // Only split if playhead is within the clip bounds
    if (relativeTime > 0 && relativeTime < clipDuration) {
      const result = splitClip(clip.id, relativeTime)
      if (result) {
        selectClip(result.firstIndex)
      }
      closeContextMenu()
    }
  }
}

const deleteClip = (clipIndex: number | null) => {
  if (clipIndex !== null) {
    const clip = editorState.clips[clipIndex]
    if (clip) {
      removeClip(clip.id)
      closeContextMenu()
    }
  }
}

const duplicateClipAtIndex = (clipIndex: number | null) => {
  if (clipIndex !== null) {
    const clip = editorState.clips[clipIndex]
    if (clip) {
      duplicateClip(clip.id)
      closeContextMenu()
    }
  }
}

// Timeline zoom controls
const zoomTimeline = (action: 'in' | 'out' | 'fit' | 'reset') => {
  const timelineTrackElement = timelineTrack.value
  if (!timelineTrackElement) return

  switch (action) {
    case 'in':
      timelineZoom.value = Math.min(5, timelineZoom.value * 1.2) // More granular zoom
      break
    case 'out':
      timelineZoom.value = Math.max(0.1, timelineZoom.value / 1.2) // More granular zoom out
      break
    case 'fit':
      // Calculate zoom to fit all clips
      const totalDuration = editorState.totalDuration
      if (totalDuration > 0) {
        const trackWidth = timelineTrackElement.clientWidth
        const minZoom = trackWidth / (totalDuration * 50) // Better fit calculation
        timelineZoom.value = Math.max(0.1, Math.min(5, minZoom))
      }
      break
    case 'reset':
      timelineZoom.value = 1 // Reset to 100%
      break
  }

  // Update timeline transform
  updateTimelineTransform()
}

const updateTimelineTransform = () => {
  const timelineTrackElement = timelineTrack.value
  if (!timelineTrackElement) return

  const scale = timelineZoom.value
  timelineTrackElement.style.transform = `scaleX(${scale})`
  timelineTrackElement.style.transformOrigin = 'left center'
}

// Timeline scrubbing
const handleTimelineClick = (event: MouseEvent) => {
  // If we're dragging, don't handle click
  if (dragState.value?.isDragging) return

  const timelineContainer = event.currentTarget as HTMLElement
  if (!timelineContainer) return

  const rect = timelineContainer.getBoundingClientRect()
  const clickX = event.clientX - rect.left
  const containerWidth = rect.width

  // Calculate the time based on click position and current zoom
  const timePerPixel = editorState.totalDuration / (containerWidth / timelineZoom.value)
  const newTime = clickX * timePerPixel

  // Update current time and video position
  editorState.currentTime = Math.max(0, Math.min(editorState.totalDuration, newTime))
  if (previewVideo.value) {
    previewVideo.value.currentTime = editorState.currentTime
  }

  console.log(`Scrubbed to: ${formatTime(editorState.currentTime)}`)
}

const startTimelineDrag = (event: MouseEvent) => {
  // Only start dragging if clicking on empty space (not on clips)
  const target = event.target as HTMLElement
  if (target.closest('.video-clip') || target.closest('.trim-handle')) {
    return
  }

  event.preventDefault()

  dragState.value = {
    isDragging: true,
    type: 'timeline-scrub',
    clipIndex: null,
    startX: event.clientX,
    startTime: editorState.currentTime
  }

  document.addEventListener('mousemove', handleTimelineDrag)
  document.addEventListener('mouseup', endTimelineDrag)
}

// Timeline hover for time preview
const handleTimelineHover = (event: MouseEvent) => {
  const timelineContainer = event.currentTarget as HTMLElement
  if (!timelineContainer) return

  const rect = timelineContainer.getBoundingClientRect()
  const hoverX = event.clientX - rect.left
  const containerWidth = rect.width

  // Calculate the time based on hover position and current zoom
  const timePerPixel = editorState.totalDuration / (containerWidth * timelineZoom.value)
  const hoverTime = hoverX * timePerPixel

  hoveredTime.value = Math.max(0, Math.min(editorState.totalDuration, hoverTime))
  tooltipPosition.value = { x: event.clientX, y: event.clientY - 50 }
  showTimeTooltip.value = true
}

const hideTimeTooltip = () => {
  showTimeTooltip.value = false
  hoveredTime.value = null
}

// Keyboard shortcuts
const handleKeyDown = (e: KeyboardEvent) => {
  // Only handle shortcuts when not typing in inputs
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
    return
  }

  switch (e.key) {
    case 's':
    case 'S':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        splitClipAtPlayhead()
      }
      break
    case '=':
    case '+':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomTimeline('in')
      }
      break
    case '-':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomTimeline('out')
      }
      break
    case '0':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomTimeline('fit')
      }
      break
    case 'Delete':
    case 'Backspace':
      // TODO: Implement delete clip functionality
      break
  }
}
const dragState = ref<{
  isDragging: boolean
  type: 'move' | 'trim-start' | 'trim-end' | 'playhead' | null
  clipIndex: number | null
  startX: number
  startTime: number
  originalStartTime?: number
  originalEndTime?: number
  trackId?: string
}>()

// Methods
const handleImportFromLibrary = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = `${SUPPORTED_VIDEO_TYPES.join(',')},${SUPPORTED_AUDIO_TYPES.join(',')},${SUPPORTED_IMAGE_TYPES.join(',')}`
  input.multiple = true

  input.onchange = async (e) => {
    const files = (e.target as HTMLInputElement).files
    if (!files || files.length === 0) return

    // Clear previous errors
    importError.value = ''

    try {
      isImporting.value = true

      // Process each file
      for (const file of Array.from(files)) {
        try {
          // Determine file type and handle accordingly
          if (SUPPORTED_VIDEO_TYPES.some(type => file.type.includes(type.replace('video/', '')))) {
            const validationError = validateVideoFile(file)
            if (validationError) {
              importError.value = validationError
              continue
            }
            await addVideoClip(file)
          } else if (SUPPORTED_AUDIO_TYPES.some(type => file.type.includes(type.replace('audio/', '')))) {
            // Handle audio file - addVideoClip handles audio files too
            const audioClipId = await addVideoClip(file)
            if (audioClipId) {
              const clip = editorState.clips.find((c: VideoClip) => c.id === audioClipId)
              if (clip && assetLibrary.value) {
                assetLibrary.value.addAsset(file, {
                  width: clip.width,
                  height: clip.height,
                  duration: clip.originalDuration,
                  fps: clip.fps
                })
              }
              console.log(`Successfully imported audio: ${file.name}`)
            }
          } else if (SUPPORTED_IMAGE_TYPES.some(type => file.type.includes(type.replace('image/', '')))) {
            // Handle image file
            const imageClipId = await addImageClip(file)
            if (imageClipId) {
              const clip = editorState.clips.find((c: VideoClip) => c.id === imageClipId)
              if (clip && assetLibrary.value) {
                assetLibrary.value.addAsset(file, {
                  width: clip.width,
                  height: clip.height,
                  duration: clip.originalDuration
                })
              }
              console.log(`Successfully imported image: ${file.name}`)
            }
          } else {
            importError.value = `Unsupported file type: ${file.type}`
          }
        } catch (error) {
          console.error(`Error importing ${file.name}:`, error)
          importError.value = `Failed to import ${file.name}`
        }
      }
    } finally {
      isImporting.value = false
    }
  }

  input.click()
}

const handleAddVideoClip = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = SUPPORTED_VIDEO_TYPES.join(',')
  input.multiple = false

  input.onchange = async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return

    // Clear previous errors
    importError.value = ''

    // Validate file
    const validationError = validateVideoFile(file)
    if (validationError) {
      importError.value = validationError
      return
    }

    try {
      isImporting.value = true
      console.log('Starting video import for:', file.name)

      // Add the video clip (now async)
      const clipId = await addVideoClip(file)
      console.log('Video clip added, clipId:', clipId)
      console.log('Current clips in state:', editorState.clips.length)

      const clip = editorState.clips.find((c: VideoClip) => c.id === clipId)
      console.log('Found clip in state:', !!clip)

      if (clip) {
        console.log('Clip details:', clip)
        // Set the video URL for preview
        currentVideoUrl.value = clip.url

        // Add to asset library
        if (assetLibrary.value) {
          assetLibrary.value.addAsset(file, {
            width: clip.width,
            height: clip.height,
            duration: clip.originalDuration,
            fps: clip.fps
          })
        }

        // Show success feedback
        console.log(`Successfully imported: ${file.name} (${formatFileSize(file.size)})`)
        console.log(`Video metadata: ${clip.width}x${clip.height}, ${clip.fps}fps, ${formatTime(clip.originalDuration)}`)

        // Auto-select the newly added clip
        const clipIndex = editorState.clips.findIndex((c: VideoClip) => c.id === clipId)
        console.log('Clip index:', clipIndex)
        if (clipIndex !== -1) {
          selectClip(clipIndex)
        }
      }
    } catch (error) {
      console.error('Error importing video file:', error)
      importError.value = `Failed to import ${file.name}. The file may be corrupted or unsupported.`
    } finally {
      isImporting.value = false
    }
  }

  input.click()
}

const handleSelectClip = (index: number) => {
  console.log('Selecting clip at index:', index, 'of', editorState.clips.length)
  selectClip(index)
  const clip = editorState.clips[index]
  if (clip) {
    console.log('Selected clip:', { id: clip.id, startTime: clip.startTime, endTime: clip.endTime })
    currentVideoUrl.value = clip.url
    editorState.currentTime = clip.startTime
  } else {
    console.error('Clip not found at index:', index)
  }
}

const playPause = () => {
  if (!previewVideo.value) return

  if (editorState.isPlaying) {
    previewVideo.value.pause()
  } else {
    previewVideo.value.play()
  }
  editorState.isPlaying = !editorState.isPlaying
}

// Export video functionality
const exportVideo = async () => {
  if (!previewVideo.value || editorState.clips.length === 0) {
    exportError.value = 'No video loaded to export'
    return
  }

  try {
    isExporting.value = true
    exportProgress.value = 0
    exportError.value = ''
    showExportDialog.value = false

    const video = previewVideo.value
    const duration = editorState.totalDuration

    if (duration <= 0) {
      exportError.value = 'Invalid video duration'
      return
    }

    // For this implementation, we'll use a simple approach
    // In a production app, you'd want a proper video composition engine
    console.log(`Starting export with ${selectedExportQuality.value.name} quality (${selectedExportQuality.value.bitrate} bps)`)

    // Simulate export progress
    const progressInterval = setInterval(() => {
      exportProgress.value += Math.random() * 15
      if (exportProgress.value >= 90) {
        clearInterval(progressInterval)
      }
    }, 200)

    // Create a canvas for video rendering
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    // Set canvas size based on video dimensions
    const clip = editorState.clips[0] // Use first clip for dimensions
    if (clip?.width && clip?.height) {
      canvas.width = clip.width
      canvas.height = clip.height
    } else {
      canvas.width = 1920
      canvas.height = 1080
    }

    // Try to use MP4 with H.264, fallback to WebM
    const stream = canvas.captureStream(30) // 30 FPS

    // Check for supported MIME types
    const supportedTypes = [
      'video/mp4;codecs=h264',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm'
    ]

    let selectedMimeType = 'video/webm' // fallback
    for (const mimeType of supportedTypes) {
      if (MediaRecorder.isTypeSupported(mimeType)) {
        selectedMimeType = mimeType
        break
      }
    }

    const mediaRecorder = new MediaRecorder(stream, {
      mimeType: selectedMimeType,
      videoBitsPerSecond: selectedExportQuality.value.bitrate
    })

    const chunks: Blob[] = []

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data)
      }
    }

    mediaRecorder.onstop = () => {
      clearInterval(progressInterval)
      exportProgress.value = 100

      // Create final video blob
      const finalBlob = new Blob(chunks, { type: selectedMimeType })

      // Determine file extension based on MIME type
      const extension = selectedMimeType.includes('mp4') ? 'mp4' : 'webm'

      // Create download link
      const url = URL.createObjectURL(finalBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `edited-video-${selectedExportQuality.value.name.toLowerCase()}.${extension}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      console.log(`Export completed: ${finalBlob.size} bytes as ${selectedMimeType}`)
      isExporting.value = false
    }

    // Start recording
    mediaRecorder.start(100) // Record in 100ms chunks

    // Simple frame rendering (in a real app, this would be more sophisticated)
    let currentTime = 0
    const frameInterval = setInterval(() => {
      if (currentTime >= duration) {
        clearInterval(frameInterval)
        mediaRecorder.stop()
        return
      }

      // Update video current time and render frame
      video.currentTime = currentTime

      // Wait for video to load the frame, then capture to canvas
      video.onseeked = () => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      }

      currentTime += 1/30 // 30 FPS
    }, 33) // ~30 FPS

  } catch (error) {
    console.error('Export failed:', error)
    exportError.value = `Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    isExporting.value = false
  }
}

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const formatTimecode = (seconds: number) => {
  const hours = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const fps = 30 // Assuming 30fps
  const frames = Math.floor((seconds % 1) * fps)
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
}

const onVideoLoad = () => {
  if (!previewVideo.value) return

  const duration = previewVideo.value.duration
  editorState.totalDuration = Math.max(editorState.totalDuration, duration)

  // Find the clip that matches the current video URL and update its metadata
  const currentClip = editorState.clips.find((clip: VideoClip) => clip.url === currentVideoUrl.value)
  if (currentClip) {
    updateClipMetadata(currentClip.id, duration)
  }

  console.log(`Video loaded: ${formatTime(duration)} duration`)
}

const onTimeUpdate = () => {
  if (!previewVideo.value) return
  editorState.currentTime = previewVideo.value.currentTime
}

const addTransitionAtCurrentTime = (type: 'fade-to-black' | 'dip-to-white' | 'dip-to-black') => {
  addTransition(type, editorState.currentTime, 1.0)
  showTransitionMenu.value = false
}

const handleClickOutside = (event: Event) => {
  const target = event.target as HTMLElement
  if (!target.closest('.relative')) {
    showTransitionMenu.value = false
  }
  if (!target.closest('.context-menu') && !target.closest('.video-clip')) {
    closeContextMenu()
  }
}

// Watchers
watch(timelineZoom, () => {
  updateTimelineTransform()
})

// Lifecycle
onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeyDown)
  // Initialize timeline transform
  updateTimelineTransform()
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeyDown)
  if (dragState.value?.isDragging) {
    document.removeEventListener('mousemove', handleDrag)
    document.removeEventListener('mouseup', endDrag)
    document.removeEventListener('mousemove', handleTimelineDrag)
    document.removeEventListener('mouseup', endTimelineDrag)
  }
})

const startDrag = (event: MouseEvent, clipIndex: number, type: 'move' | 'trim-start' | 'trim-end') => {
  event.preventDefault()
  event.stopPropagation() // Prevent event from bubbling to timeline

  console.log('startDrag called:', { type, clipIndex, target: event.target })

  if (clipIndex < 0 || clipIndex >= editorState.clips.length) {
    console.error('Invalid clip index:', clipIndex)
    return
  }

  const clip = editorState.clips[clipIndex]
  if (!clip) {
    console.error('Clip not found at index:', clipIndex)
    return
  }

  console.log('Starting drag:', { type, clipIndex, clipId: clip.id, startTime: clip.startTime, endTime: clip.endTime })

  dragState.value = {
    isDragging: true,
    type,
    clipIndex,
    startX: event.clientX,
    startTime: type === 'move' ? clip.startTime : editorState.currentTime,
    originalStartTime: clip.startTime,
    originalEndTime: clip.endTime,
    trackId: clip.trackId
  }
  document.addEventListener('mousemove', handleDrag)
  document.addEventListener('mouseup', endDrag)
}

const startPlayheadDrag = (event: MouseEvent) => {
  event.preventDefault()
  dragState.value = {
    isDragging: true,
    type: 'playhead',
    clipIndex: null,
    startX: event.clientX,
    startTime: editorState.currentTime
  }
  document.addEventListener('mousemove', handleDrag)
  document.addEventListener('mouseup', endDrag)
}

const handleTimelineDrag = (event: MouseEvent) => {
  if (!dragState.value || !dragState.value.isDragging || dragState.value.type !== 'timeline-scrub') return

  const timelineContainer = timelineTrack.value
  if (!timelineContainer) return

  const rect = timelineContainer.getBoundingClientRect()
  const currentX = event.clientX - rect.left
  const containerWidth = rect.width

  // Calculate the time based on current position and current zoom
  const timePerPixel = editorState.totalDuration / (containerWidth * timelineZoom.value)
  const newTime = currentX * timePerPixel

  // Update current time and video position
  editorState.currentTime = Math.max(0, Math.min(editorState.totalDuration, newTime))
  if (previewVideo.value) {
    previewVideo.value.currentTime = editorState.currentTime
  }
}

const handleDrag = (event: MouseEvent) => {
  if (!dragState.value || !dragState.value.isDragging || !timelineTrack.value) return

  const deltaX = event.clientX - dragState.value.startX

  // Get the actual bounding rect of the timeline track (accounts for zoom transform)
  const trackRect = timelineTrack.value.getBoundingClientRect()
  const trackWidth = trackRect.width

  // Calculate time per pixel accounting for zoom
  // The track is scaled by timelineZoom.value, so we need to account for this
  const timePerPixel = editorState.totalDuration / (trackWidth / timelineZoom.value)
  const deltaTime = deltaX * timePerPixel

  console.log('Drag:', {
    deltaX,
    trackWidth,
    timePerPixel,
    deltaTime,
    dragType: dragState.value.type
  })

  if (dragState.value.type === 'playhead') {
    let newTime = Math.max(0, Math.min(editorState.totalDuration, dragState.value.startTime + deltaTime))

    // Snap to grid if enabled
    if (editorState.snapToGrid) {
      const gridInterval = 1 / editorState.gridSize // seconds per grid unit
      newTime = Math.round(newTime / gridInterval) * gridInterval
    }

    editorState.currentTime = newTime
    if (previewVideo.value) {
      previewVideo.value.currentTime = newTime
    }
  } else if (dragState.value.type === 'move' && dragState.value.clipIndex !== null) {
    const clip = editorState.clips[dragState.value.clipIndex]
    const duration = clip.endTime - clip.startTime
    let newStart = Math.max(0, dragState.value.startTime + deltaTime)

    // Snap to grid if enabled
    if (editorState.snapToGrid) {
      const gridInterval = 1 / editorState.gridSize
      newStart = Math.round(newStart / gridInterval) * gridInterval
    }

    // Check for collisions with other clips on the same track
    const trackClips = editorState.clips.filter(c => c.trackId === dragState.value!.trackId && c.id !== clip.id)
    let canMove = true

    for (const otherClip of trackClips) {
      if (newStart < otherClip.endTime && (newStart + duration) > otherClip.startTime) {
        canMove = false
        break
      }
    }

    if (canMove && newStart + duration <= editorState.totalDuration) {
      moveClip(clip.id, newStart)
    }
  } else if (dragState.value.clipIndex !== null) {
    const clip = editorState.clips[dragState.value.clipIndex]
    if (dragState.value.type === 'trim-start') {
      let newStartTime = Math.max(0, Math.min(clip.endTime - 0.1, dragState.value.startTime + deltaTime))

      // Snap to grid if enabled
      if (editorState.snapToGrid) {
        const gridInterval = 0.1 / editorState.gridSize
        newStartTime = Math.round(newStartTime / gridInterval) * gridInterval
      }

      trimClip(clip.id, newStartTime, clip.trimEnd)
    } else if (dragState.value.type === 'trim-end') {
      let newEndTime = Math.max(clip.startTime + 0.1, Math.min(clip.originalDuration, dragState.value.startTime + deltaTime))

      // Snap to grid if enabled
      if (editorState.snapToGrid) {
        const gridInterval = 0.1 / editorState.gridSize
        newEndTime = Math.round(newEndTime / gridInterval) * gridInterval
      }

      trimClip(clip.id, clip.trimStart, newEndTime)
    }
  }
}

const endDrag = () => {
  console.log('Ending drag:', dragState.value?.type)
  dragState.value = {
    isDragging: false,
    type: null,
    clipIndex: null,
    startX: 0,
    startTime: 0
  }
  document.removeEventListener('mousemove', handleDrag)
  document.removeEventListener('mouseup', endDrag)
}

const endTimelineDrag = () => {
  console.log('Ending timeline drag')
  dragState.value = {
    isDragging: false,
    type: null,
    clipIndex: null,
    startX: 0,
    startTime: 0
  }
  document.removeEventListener('mousemove', handleTimelineDrag)
  document.removeEventListener('mouseup', endTimelineDrag)
}

onMounted(() => {
  // Initialize with a sample video clip for demo purposes
  // In a real app, this would be handled by the addVideoClip function
  // videoClips.value.push({
  //   id: '1',
  //   name: 'Sample Video',
  //   url: '/sample-video.mp4',
  //   startTime: 0,
  //   endTime: 10,
  //   originalDuration: 10
  // })
})

onUnmounted(() => {
  if (dragState.value?.isDragging) {
    document.removeEventListener('mousemove', handleDrag)
    document.removeEventListener('mouseup', endDrag)
  }
})
</script>
