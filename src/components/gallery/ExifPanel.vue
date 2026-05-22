<template>
  <div class="panel-section" v-if="exif">
    <div class="section-header">
      <p class="section-title">EXIF 拍摄信息</p>
    </div>
    <div class="metadata-card">
      <div class="meta-row" v-if="exif.make || exif.model">
        <span class="meta-label">相机</span>
        <span class="meta-value">{{ [exif.make, exif.model].filter(Boolean).join(' ') }}</span>
      </div>
      <div class="meta-row" v-if="exif.dateTaken">
        <span class="meta-label">拍摄日期</span>
        <span class="meta-value">{{ exif.dateTaken }}</span>
      </div>
      <div class="meta-row" v-if="exif.iso">
        <span class="meta-label">ISO</span>
        <span class="meta-value">{{ exif.iso }}</span>
      </div>
      <div class="meta-row" v-if="exif.aperture">
        <span class="meta-label">光圈</span>
        <span class="meta-value">{{ exif.aperture }}</span>
      </div>
      <div class="meta-row" v-if="exif.shutterSpeed">
        <span class="meta-label">快门</span>
        <span class="meta-value">{{ exif.shutterSpeed }}</span>
      </div>
      <div class="meta-row" v-if="exif.focalLength">
        <span class="meta-label">焦距</span>
        <span class="meta-value">{{ exif.focalLength }}</span>
      </div>
      <div class="meta-row" v-if="exif.imageWidth && exif.imageHeight">
        <span class="meta-label">尺寸</span>
        <span class="meta-value">{{ exif.imageWidth }} × {{ exif.imageHeight }}</span>
      </div>
      <div class="meta-row" v-if="!exif.make && !exif.dateTaken">
        <span class="meta-label hint">无 EXIF</span>
        <span class="meta-value hint">该图片不含拍摄元数据</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ExifData } from '../../utils/exif';

defineProps<{ exif: ExifData | null }>();
</script>

<style scoped>
.hint { color: var(--text-disabled); font-style: italic; }
</style>
