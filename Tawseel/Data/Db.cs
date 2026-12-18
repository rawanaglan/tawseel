using System.Data;
using System.Reflection;
using Microsoft.Data.SqlClient;

namespace Tawseel.Data;

/// <summary>
/// The only place that talks to SQL Server. Every call goes to a Milestone 2
/// procedure, function or view (or a Team_87.sql helper). Parameters are always
/// sent as SQL parameters, never glued into the SQL text.
/// </summary>
public sealed class Db
{
    private readonly string _connectionString;

    public Db(IConfiguration config)
    {
        _connectionString = config.GetConnectionString("Tawseel")
            ?? throw new InvalidOperationException("The connection string 'Tawseel' is missing from appsettings.json.");
    }

    private async Task<SqlConnection> OpenAsync()
    {
        var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync();
        return connection;
    }

    /// <summary>Runs a SELECT (view or table-valued function) and returns the rows.</summary>
    public async Task<List<Dictionary<string, object?>>> QueryAsync(string sql, object? args = null)
    {
        await using var connection = await OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        AddParameters(command, args);
        await using var reader = await command.ExecuteReaderAsync();

        var rows = new List<Dictionary<string, object?>>();
        while (await reader.ReadAsync())
        {
            var row = new Dictionary<string, object?>(reader.FieldCount, StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < reader.FieldCount; i++)
                row[reader.GetName(i)] = reader.IsDBNull(i) ? null : reader.GetValue(i);
            rows.Add(row);
        }
        return rows;
    }

    /// <summary>Runs a SELECT and returns the first row, or null.</summary>
    public async Task<Dictionary<string, object?>?> OneAsync(string sql, object? args = null)
        => (await QueryAsync(sql, args)).FirstOrDefault();

    /// <summary>Runs a SELECT of one value, used for scalar functions such as the login functions.</summary>
    public async Task<T?> ScalarAsync<T>(string sql, object? args = null)
    {
        await using var connection = await OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        AddParameters(command, args);
        var value = await command.ExecuteScalarAsync();
        if (value is null || value is DBNull) return default;
        var target = Nullable.GetUnderlyingType(typeof(T)) ?? typeof(T);
        return (T)Convert.ChangeType(value, target);
    }

    /// <summary>
    /// Executes a stored procedure and returns its RETURN code (0 = success, negative = the
    /// Milestone 2 error codes). Property names of <paramref name="args"/> must match the
    /// procedure's parameter names. Names listed in <paramref name="outputs"/> are OUTPUT parameters.
    /// </summary>
    public async Task<ProcResult> ExecAsync(string procedure, object? args = null, params string[] outputs)
    {
        await using var connection = await OpenAsync();
        await using var command = new SqlCommand(procedure, connection) { CommandType = CommandType.StoredProcedure };
        AddParameters(command, args);

        foreach (var name in outputs)
            command.Parameters["@" + name].Direction = ParameterDirection.InputOutput;

        var returnValue = command.Parameters.Add("@RETURN_VALUE", SqlDbType.Int);
        returnValue.Direction = ParameterDirection.ReturnValue;

        await command.ExecuteNonQueryAsync();

        var outputValues = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        foreach (var name in outputs)
        {
            var value = command.Parameters["@" + name].Value;
            outputValues[name] = value is DBNull ? null : value;
        }

        var code = returnValue.Value is int i ? i : 0;
        return new ProcResult(code, outputValues);
    }

    private static void AddParameters(SqlCommand command, object? args)
    {
        if (args is null) return;
        foreach (var property in args.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance))
            command.Parameters.AddWithValue("@" + property.Name, ToDbValue(property.GetValue(args)));
    }

    private static object ToDbValue(object? value) => value switch
    {
        null => DBNull.Value,
        DateOnly d => d.ToDateTime(TimeOnly.MinValue),
        TimeOnly t => t.ToTimeSpan(),
        _ => value
    };
}

public sealed record ProcResult(int Code, Dictionary<string, object?> Outputs);
