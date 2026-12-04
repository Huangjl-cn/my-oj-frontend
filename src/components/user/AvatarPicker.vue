<template>
  <div class="avatar-picker" role="radiogroup" aria-label="选择头像">
    <div class="style-tabs" role="tablist" aria-label="头像风格">
      <button
        v-if="showCustom"
        type="button"
        role="tab"
        :aria-selected="activeGroupValue === CUSTOM_GROUP"
        :class="{ on: activeGroupValue === CUSTOM_GROUP }"
        @click="activeGroupValue = CUSTOM_GROUP"
      >
        自定义
      </button>
      <button
        v-for="group in USER_AVATAR_GROUPS"
        :key="group.value"
        type="button"
        role="tab"
        :aria-selected="activeGroupValue === group.value"
        :class="{ on: activeGroupValue === group.value }"
        @click="activeGroupValue = group.value"
      >
        {{ group.label }}
      </button>
    </div>
    <div v-if="activeGroupValue === CUSTOM_GROUP" class="avatar-grid">
      <button
        v-if="customAvatar"
        :class="['avatar-option', { selected: modelValue === customAvatar }]"
        type="button"
        role="radio"
        :aria-checked="modelValue === customAvatar"
        aria-label="自定义头像"
        title="自定义头像"
        @click="$emit('update:modelValue', customAvatar)"
      >
        <UserAvatar :avatar="customAvatar" name="自定义头像" :size="44" />
      </button>
      <button
        v-if="uploadable"
        class="avatar-option"
        type="button"
        aria-label="上传图片"
        title="上传图片"
        @click="fileInput?.click()"
      >
        <span class="upload-mark" aria-hidden="true">
          <AppIcon name="plus" :size="18" />
        </span>
      </button>
    </div>
    <div v-else-if="activeGroup" :key="activeGroup.value" class="avatar-grid">
      <button
        v-for="avatar in activeGroup.avatars"
        :key="avatar.value"
        :class="['avatar-option', { selected: modelValue === avatar.value }]"
        type="button"
        role="radio"
        :aria-checked="modelValue === avatar.value"
        :aria-label="avatar.label"
        :title="avatar.label"
        @click="$emit('update:modelValue', avatar.value)"
      >
        <UserAvatar :avatar="avatar.value" :name="avatar.label" :size="44" />
      </button>
    </div>
    <template v-if="uploadable">
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        hidden
        @change="onFileChange"
      />
      <AvatarCropDialog
        v-model:visible="cropOpen"
        :file="cropFile"
        @done="$emit('update:modelValue', $event)"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, defineEmits, defineProps, ref, watch } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import AvatarCropDialog from "@/components/user/AvatarCropDialog.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { USER_AVATAR_GROUPS, isUploadedAvatar } from "@/constants/userAvatars";

/**
 * 选头像：预设的几组，加「自定义」——自己传的图（uploadable 时可以传新的，裁好后选中，保存资料才生效）。
 * 管理员改别人资料时不能传，只能保留这个人自己传的或换成预设的
 */
const props = defineProps<{
  modelValue?: string;
  uploadable?: boolean;
}>();

defineEmits<{
  (event: "update:modelValue", value: string): void;
}>();

const CUSTOM_GROUP = "custom";

const activeGroupValue = ref(USER_AVATAR_GROUPS[0].value);
const activeGroup = computed(() =>
  USER_AVATAR_GROUPS.find((group) => group.value === activeGroupValue.value)
);

/** 自己传的头像：换成预设的以后还留在「自定义」里，可以再选回来 */
const customAvatar = ref("");
const showCustom = computed(
  () => props.uploadable || Boolean(customAvatar.value)
);

const fileInput = ref<HTMLInputElement | null>(null);
const cropOpen = ref(false);
const cropFile = ref<File | null>(null);

const onFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // 清掉，同一张图可以再选一次
  input.value = "";
  if (!file) return;
  cropFile.value = file;
  cropOpen.value = true;
};

watch(
  () => props.modelValue,
  (avatar) => {
    if (isUploadedAvatar(avatar)) {
      customAvatar.value = avatar;
      activeGroupValue.value = CUSTOM_GROUP;
      return;
    }
    const selectedGroup = USER_AVATAR_GROUPS.find((group) =>
      group.avatars.some((option) => option.value === avatar)
    );
    if (selectedGroup) activeGroupValue.value = selectedGroup.value;
  },
  { immediate: true }
);
</script>

<style scoped>
.avatar-picker {
  display: grid;
  gap: 12px;
}

.style-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}

.style-tabs button {
  height: 30px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
}

.style-tabs button:hover {
  color: var(--ink);
}

.style-tabs button.on {
  background: var(--fill);
  color: var(--ink);
  font-weight: 600;
}

.avatar-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(52px, 1fr));
  gap: 6px;
}

.avatar-option {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  padding: 0;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  cursor: pointer;
  transition: background-color var(--motion-fast) ease;
}

.avatar-option:hover {
  background: var(--fill);
}

.avatar-option.selected {
  background: var(--fill);
  box-shadow: inset 0 0 0 2px var(--ink);
}

.upload-mark {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px dashed var(--line-strong);
  border-radius: 50%;
  color: var(--muted);
  transition: color var(--motion-fast) ease,
    border-color var(--motion-fast) ease;
}

.avatar-option:hover .upload-mark {
  border-color: var(--ink);
  color: var(--ink);
}

.avatar-option:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
