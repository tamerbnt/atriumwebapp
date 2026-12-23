using System.Text.Json;
using System.Text.Json.Serialization;

namespace Atrium.Desktop.Bridge;

public sealed class BridgeRequestEnvelope
{
    [JsonPropertyName("kind")]
    public string? Kind { get; set; }

    [JsonPropertyName("requestId")]
    public string? RequestId { get; set; }

    [JsonPropertyName("method")]
    public string? Method { get; set; }

    [JsonPropertyName("params")]
    public JsonElement? Params { get; set; }
}

public sealed class BridgeError
{
    [JsonPropertyName("code")]
    public string Code { get; set; } = "BRIDGE_ERROR";

    [JsonPropertyName("message")]
    public string Message { get; set; } = "Unexpected bridge error.";
}

public sealed class BridgeResponseEnvelope
{
    [JsonPropertyName("kind")]
    public string Kind { get; } = "response";

    [JsonPropertyName("requestId")]
    public string RequestId { get; set; } = "";

    [JsonPropertyName("ok")]
    public bool Ok { get; set; }

    [JsonPropertyName("data")]
    public object? Data { get; set; }

    [JsonPropertyName("error")]
    public BridgeError? Error { get; set; }
}

public sealed class BridgeEventEnvelope
{
    [JsonPropertyName("kind")]
    public string Kind { get; } = "event";

    [JsonPropertyName("event")]
    public string Event { get; set; } = "";

    [JsonPropertyName("payload")]
    public object? Payload { get; set; }
}

public sealed class OpenFileParams
{
    [JsonPropertyName("title")]
    public string? Title { get; set; }

    [JsonPropertyName("filter")]
    public string? Filter { get; set; }

    [JsonPropertyName("multiSelect")]
    public bool MultiSelect { get; set; }
}

public sealed class SaveFileParams
{
    [JsonPropertyName("title")]
    public string? Title { get; set; }

    [JsonPropertyName("defaultFileName")]
    public string? DefaultFileName { get; set; }

    [JsonPropertyName("filter")]
    public string? Filter { get; set; }
}

public sealed class OpenExternalParams
{
    [JsonPropertyName("url")]
    public string? Url { get; set; }
}

public sealed class SetThemeParams
{
    [JsonPropertyName("theme")]
    public string? Theme { get; set; }
}
