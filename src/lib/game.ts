import { blink } from '@/blink/client'

export { categories } from './categories'
export const categoryColors = ['bg-[#ef476f]','bg-[#f78c6b]','bg-[#ffd166]','bg-[#06d6a0]','bg-[#118ab2]','bg-[#9a6a45]']
export type Phase = 'lobby'|'display'|'betting'|'answer'|'result'|'center-dice'|'center-wheel'|'victory'
export type GameEvent = { phase: Phase; category?: string; question?: Question; players?: Player[]; pointsToWin?: number; municipality?: string; correctAnswer?: string; winner?: string; activePlayerId?: string; answerOptions?: string[]; center?: { active:boolean; target:number; progress:number } }
export type Player = { id:string; name:string; birthdate:string; score:number; cheeses:number; bet?:string; answer?:string }
export type Question = { id:string; category:string; type:string; text:string; videoUrl?:string|null;imageUrl?:string|null; correctAnswer:string; wrong1:string; wrong2:string; wrong3:string; municipality?:string|null }
export const createRoomCode = () => Math.random().toString(36).slice(2, 8).toUpperCase()
export const normalizeRoomCode = (code:string) => code.trim().toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)
export const roomChannel = (code:string) => blink.realtime.channel(`borgerspillet-room-${normalizeRoomCode(code)}`)
export function ageFromBirthdate(value:string) { const born=new Date(value); const now=new Date(); let age=now.getFullYear()-born.getFullYear(); if(now < new Date(now.getFullYear(),born.getMonth(),born.getDate())) age--; return age }
export function answersForAge(question:Question, age:number) { const wrong=[question.wrong1,question.wrong2,question.wrong3]; const count=age<10?1:age<15?2:3; return shuffle([question.correctAnswer,...shuffle(wrong).slice(0,count)]) }
export function shuffle<T>(items:T[]) { return [...items].sort(()=>Math.random()-.5) }
export function betOptions(playerCount:number) { if(playerCount<=10) return Array.from({length:playerCount+1},(_,i)=>`${Math.round(i/playerCount*100)}%`); return ['0–10%','11–20%','21–30%','31–40%','41–50%','51–60%','61–70%','71–80%','81–90%','91–100%'] }
export function isCorrectBet(bet:string|undefined, correctCount:number, playerCount:number) {
  if (!bet || playerCount < 1) return false
  const percentage = Math.round(correctCount / playerCount * 100)
  if (playerCount <= 10) return bet === `${percentage}%`
  const [from,to] = bet.replace('%','').split('–').map(Number)
  return percentage >= from && percentage <= to
}