import {test,expect,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {decode} from '../../src/model/operations'
import {metrics} from '../../src/model/analysis'
import {type Project} from '../../src/model/schema'
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
async function backup(page:Page){
 await page.getByTitle('Export',{exact:true}).click()
 const wait=page.waitForEvent('download')
 await button(page,'Habitat project').click()
 const dl=await wait
 const data=await readFile(await dl.path(),'utf8')
 await page.keyboard.press('Escape')
 return {data,p:decode(JSON.parse(data))}
}
async function input(page:Page,name:string,value:string){
 const field=page.getByLabel(name,{exact:true})
 await field.fill(value)
 await field.press('Enter')
}
test('blank site to building, plan to WebGL, undo, recovery and backup',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('./')
 await button(page,'New project').click()
 await page.getByLabel('Project name').fill('Workshop')
 await button(page,'Create project').click()
 const plan=page.getByTestId('plan');await plan.waitFor()
 const pt=await plan.boundingBox()
 const x=pt!.x+pt!.width/2,y=pt!.y+pt!.height/2
 await page.keyboard.press('b')
 await page.mouse.click(x-155,y-110)
 await page.keyboard.type('6,4')
 await page.keyboard.press('Enter')
 await expect(page.getByText('22.0 m²').first()).toBeVisible()
 const wall=plan.locator('polygon[data-id]').first()
 const w=(await wall.boundingBox())!
 await page.keyboard.press('d')
 await page.mouse.click(w.x+w.width*.5,w.y+w.height*.5)
 await input(page,'Width','1.2')
 await page.getByTitle('Undo',{exact:true}).click()
 await page.getByTitle('Redo',{exact:true}).click()
 await page.keyboard.press('2')
 await expect(page.locator('canvas')).toBeVisible()
 await page.getByTitle('Manage levels',{exact:true}).first().click()
 await button(page,'Duplicate selected level').click()
 await expect(page.getByText('Saved',{exact:true})).toBeVisible()
 const {data,p}=await backup(page)
 expect(p.levels).toHaveLength(2)
 expect(metrics(p).net).toBeCloseTo(44.08)
 expect(p.levels[0].entities.at(-1)).toMatchObject({type:'door',w:1.2})
 await page.reload()
 await button(page,'Open studio').click()
 await expect(page.getByLabel('Name',{exact:true})).toHaveValue('Workshop')
 await page.getByTitle('Open projects').click()
 await page.locator('input[type=file]').setInputFiles({name:'test.habitat',mimeType:'application/json',buffer:Buffer.from(data)})
 await expect(page.locator('dialog')).toHaveCount(0)
 const {p:copy}=await backup(page)
 expect(copy.id).not.toBe(p.id);expect(copy.levels).toEqual(p.levels)
 expect(errors).toEqual([])
})
