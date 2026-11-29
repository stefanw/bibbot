import * as browser from 'webextension-polyfill'
import {
  Action,
  ActionCode,
  Actions,
  ArticleInfo,
  GeniosResultCandidate,
} from './types.js'

import { STATUS_MESSAGE } from './const.js'
import converters from './converters.js'
import { selectBestGeniosMatch } from './genios_match.js'

class TabRunner {
  tabId: number
  userData: object
  articleInfo?: ArticleInfo

  constructor(tabId, userData, articleInfo?: ArticleInfo) {
    this.tabId = tabId
    this.userData = userData
    this.articleInfo = articleInfo
  }

  async runActions(actions: Actions) {
    let result
    for (const action of actions) {
      result = await this.runAction(action)
    }
    return result
  }

  async runAction(action: Action) {
    console.log('Running', action)
    const actionCode: ActionCode | null = this.getActionCode(action)
    return await this.runScript(actionCode)
  }

  async runScript(actionCode) {
    if (actionCode === null) {
      return
    }
    let result
    if (actionCode.localFunc) {
      result = await actionCode.localFunc(this)
    } else {
      result = await (chrome.scripting || browser.scripting).executeScript({
        target: {
          tabId: this.tabId,
        },
        func: actionCode.func,
        args: actionCode.args,
      })
      result = result[0].result
    }
    if (actionCode.resultFunc) {
      return actionCode.resultFunc(result)
    }
    return result
  }

  getActionCode(action: Action): ActionCode | null {
    if ('fill' in action) {
      let val
      if (action.fill.key && this.userData[action.fill.key]) {
        val = this.userData[action.fill.key]
      } else if (action.fill.providerKey) {
        val = this.userData[action.fill.providerKey]
      } else if (action.fill.value) {
        val = action.fill.value
      } else {
        return null
      }
      return {
        func: (selector, val, wait) => {
          const inner = () => {
            const el: HTMLInputElement = document.querySelector(selector)
            el.value = val
          }
          if (wait) {
            window.setTimeout(inner, wait)
          } else {
            inner()
          }
          return true
        },
        args: [action.fill.selector, val, action.wait || null],
      }
    } else if ('event' in action) {
      return {
        func: (selector, event) => {
          document.querySelector(selector).dispatchEvent(new Event(event))
        },
        args: [action.event.selector, action.event.event],
      }
    } else if ('failOnMissing' in action) {
      return {
        func: (selector) => document.querySelector(selector) !== null,
        args: [action.failOnMissing],
        resultFunc: (result) => {
          if (result === true) {
            return result
          }
          throw new Error(action.failure)
        },
      }
    } else if ('func' in action) {
      return {
        func: action.func,
        args: [this.userData],
      }
    } else if ('click' in action) {
      return {
        func: (selector, optional, wait) => {
          const inner = () => {
            const el: HTMLButtonElement = document.querySelector(selector)
            if (!optional || el !== null) {
              el.click()
            }
          }
          if (wait) {
            window.setTimeout(inner, wait)
          } else {
            inner()
          }
          return true
        },
        args: [action.click, !!action.optional, action.wait || null],
      }
    } else if ('url' in action) {
      return {
        func: (url: string) => {
          document.location.href = url
        },
        args: [typeof action.url === 'function' ? '' : action.url],
      }
    } else if ('href' in action) {
      return {
        func: (selector) => {
          document.location.href = document.querySelector(selector).href
        },
        args: [action.href],
      }
    } else if ('selectBestMatch' in action) {
      const cfg = action.selectBestMatch
      return {
        localFunc: async (runner: TabRunner) => {
          const execResult = await (
            chrome.scripting || browser.scripting
          ).executeScript({
            target: {
              tabId: runner.tabId,
            },
            func: (
              linkSelector: string,
              cardSelector: string,
              titleSelector: string,
              supertitleSelector: string,
              previewSelector: string,
            ): GeniosResultCandidate[] => {
              const links = Array.from(
                document.querySelectorAll<HTMLAnchorElement>(linkSelector),
              )
              return links
                .map((linkEl) => {
                  const card = cardSelector
                    ? linkEl.closest(cardSelector) || linkEl.parentElement
                    : linkEl.parentElement
                  const titleEl =
                    linkEl.querySelector(titleSelector) ||
                    card?.querySelector(titleSelector)
                  const supertitleEl = supertitleSelector
                    ? card?.querySelector(supertitleSelector)
                    : null
                  const previewEl = previewSelector
                    ? linkEl.querySelector(previewSelector) ||
                      card?.querySelector(previewSelector)
                    : null
                  return {
                    href: linkEl.href || '',
                    title: titleEl?.textContent?.trim() || '',
                    supertitle: supertitleEl?.textContent?.trim() || '',
                    preview: previewEl?.textContent?.trim() || '',
                  }
                })
                .filter((item) => item.href.length > 0)
            },
            args: [
              cfg.linkSelector,
              cfg.cardSelector || '',
              cfg.titleSelector,
              cfg.supertitleSelector || '',
              cfg.previewSelector || '',
            ],
          })

          const candidates: GeniosResultCandidate[] =
            execResult[0]?.result || []
          if (candidates.length === 0) {
            throw new Error(cfg.failure || 'Artikel nicht gefunden')
          }

          const { best, scored } = selectBestGeniosMatch(
            candidates,
            runner.articleInfo,
          )
          console.log(
            'BibBot Genios match candidates:',
            scored.map((s) => ({
              title: s.candidate.title,
              passed: s.passed,
              score: Number(s.score.toFixed(3)),
              matched: `${s.matchedCount}/${s.totalKeywords}`,
            })),
          )

          if (!best) {
            throw new Error(
              cfg.failure || 'Kein passender Artikel bei Genios gefunden',
            )
          }

          await (chrome.scripting || browser.scripting).executeScript({
            target: {
              tabId: runner.tabId,
            },
            func: (url: string) => {
              document.location.href = url
            },
            args: [best.candidate.href],
          })
          return true
        },
      }
    } else if ('captcha' in action) {
      return {
        func: (selector) => document.querySelector(selector) === null,
        args: [action.captcha],
        resultFunc: (result) => {
          if (result === true) {
            return result
          }
          return (sourceBot) => {
            sourceBot.callback({
              type: STATUS_MESSAGE,
              action: 'interaction_required',
            })
            return false
          }
        },
      }
    } else if ('extract' in action) {
      return {
        func: (selector) =>
          Array.from(document.querySelectorAll(selector)).map(
            (el) => el.outerHTML,
          ),
        args: [action.extract],
        resultFunc: (result) => {
          if (result.length > 0 && action.convert) {
            result = converters[action.convert](result)
          }
          return result
        },
      }
    }
  }
}

export default TabRunner
