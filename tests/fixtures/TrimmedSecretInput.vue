<script setup lang="ts">
import { ref } from "vue";
import { SecretInput } from "../../src/vue.ts";

const value = ref("");
defineExpose({ value });
</script>

<template>
  <SecretInput v-model.trim="value" />
</template>
