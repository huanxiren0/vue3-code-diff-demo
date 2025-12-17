import type { Ref } from 'vue'

export type IProps = Ref<string | boolean>

export type NumOrString = number | string

export interface IState {
  count: number
  name: string
}
