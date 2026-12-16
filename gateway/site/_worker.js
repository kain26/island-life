export default {
  fetch(request, env) {
    return env.GAME.fetch(request)
  }
}
