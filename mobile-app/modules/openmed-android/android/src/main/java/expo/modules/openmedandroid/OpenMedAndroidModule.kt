package expo.modules.openmedandroid

import com.openmed.openmedkit.OpenMedKit
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.Promise
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/**
 * Thin bridge to OpenMedKit. Returns raw entities as JSON; mapping to app findings
 * happens in TypeScript (src/processing/openmed.ts). Never logs input text.
 * Fails closed: any error rejects the promise instead of falling back to rules.
 */
class OpenMedAndroidModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OpenMedAndroid")

    AsyncFunction("analyze") { modelDirectory: String, text: String, promise: Promise ->
      try {
        val json = withContext(Dispatchers.Default) {
          OpenMedKit.fromDirectory(File(modelDirectory)).use { model ->
            val entities = model.analyzeText(text)
            val array = JSONArray()
            for (e in entities) {
              // Field names are assumed from the OpenMedKit docs; verify against the released AAR.
              array.put(JSONObject().apply {
                put("label", e.label)
                put("start", e.start)
                put("end", e.end)
                put("score", e.score)
              })
            }
            array.toString()
          }
        }
        promise.resolve(json)
      } catch (err: Exception) {
        promise.reject("OPENMED_FAILED", "OpenMed analysis failed", err)
      }
    }
  }
}
