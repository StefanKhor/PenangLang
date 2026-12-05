import Foundation
import RealityKit

func emit(_ data: [String: Any]) {
    if let bytes = try? JSONSerialization.data(withJSONObject: data), let line = String(data: bytes, encoding: .utf8) {
        print(line)
        fflush(stdout)
    }
}
@main struct Reconstruct {
    static func main() async {
        guard PhotogrammetrySession.isSupported else {
            emit(["state":"failed", "message":"Object Capture is not supported on this Mac."])
            exit(2)
        }
        if CommandLine.arguments.contains("--check") { emit(["supported":true]); return }
        guard CommandLine.arguments.count == 3 else { exit(2) }
        do {
            var config = PhotogrammetrySession.Configuration()
            config.sampleOrdering = .unordered
            config.featureSensitivity = .high
            let session = try PhotogrammetrySession(input: URL(fileURLWithPath: CommandLine.arguments[1]), configuration: config)
            let request = PhotogrammetrySession.Request.modelFile(url: URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true), detail: .preview)
            try session.process(requests: [request])
            for try await output in session.outputs {
                switch output {
                case .requestProgress(_, let fraction): emit(["state":"processing", "progress":fraction])
                case .requestError(_, let error): emit(["state":"failed", "message":String(describing:error)]); exit(1)
                case .requestComplete: emit(["state":"finishing", "progress":1])
                case .processingComplete: emit(["state":"complete"]); return
                case .invalidSample(let id, let reason): emit(["warning":"Skipped image \(id): \(reason)"])
                case .skippedSample(let id): emit(["warning":"Skipped image \(id)"])
                case .automaticDownsampling: emit(["warning":"Images downsampled by Object Capture."])
                default: break
                }
            }
        } catch { emit(["state":"failed", "message":String(describing:error)]); exit(1) }
    }
}
