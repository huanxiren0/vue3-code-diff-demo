<template>
  <div class="about" :custome="id" @click="increase">
    <button>count is {{ count }}</button>
    {{ message }}
    <div>state::::{{ state.count }}</div>
    state2===={{ count2 }}
    <div @click.stop="chageState2">state2count===={{ state2.count + 1 }}</div>
    <div>{{ emreactive }}</div>

    <div>computed===={{ countComputed }}</div>
  </div>
</template>
<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import type { IProps, IState, NumOrString } from '@/assets/type/index'
const message = ref('Hello World,hi')
const count = ref(0)
const id: IProps = ref(false)
id.value = 'ahhahah'
console.log('count====', count)
console.log('count.value===', count.value)

count.value++
console.log('count.value===', count.value)
const increase = () => {
  count.value++
  state.count++
  count2++
}

const state = reactive({ count: 0 })

const state2 = ref({ count: 0, nested: { test: ref('123') } })
const chageState2 = () => {
  let { count: state2count, nested } = state2.value
  state2.value.count++
  nested.test = '456'
  console.log('state2====', nested.test, state2.value.nested.test)
}
let { count: count2 } = state2.value
count2++
console.log('count2====', count2, state2.value.count)

const emreactive: IState = reactive({ count: 0, name: 'istate' })

//----computed----
const countComputed = computed<NumOrString>(() => {
  return state2.value.count + '1'
})
</script>
<style>
@media (min-width: 1024px) {
  .about {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
}
</style>
