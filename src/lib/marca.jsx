// Slogan e missão da DUCAI (regra fixa: em todo material de divulgação e comunicação)
export const SLOGAN = 'Uma rede de inteligência humanizada para a educação.'
export const MISSAO = 'Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.'
export const MARCA_HTML = `<p style="margin:18px 0 0;padding-top:8px;border-top:1px solid #ccc;text-align:center;font:12px sans-serif;color:#444"><b>DUCAI</b> · <i>${SLOGAN}</i><br><b>Nossa missão:</b> ${MISSAO} · www.ducai.com.br</p>`

// classe "so-impressao": aparece só no papel/PDF; sem ela, aparece também na tela
export function MarcaDucai({ soImpressao }) {
  return (
    <div className={'marca-ducai' + (soImpressao ? ' so-impressao-marca' : '')}>
      <b>DUCAI</b> · <i>{SLOGAN}</i><br /><b>Nossa missão:</b> {MISSAO} · www.ducai.com.br
    </div>
  )
}
